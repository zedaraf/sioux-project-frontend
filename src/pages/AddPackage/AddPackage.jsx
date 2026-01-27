import Webcam from "react-webcam";
import React, {
  useState,
  useRef,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import axios from "axios";
import "./AddPackage.css";
import { Header } from "../../sections/index.js";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase";
import { FirestorePaths } from "../../constants/firestoreCollections";
import { LockerModel, StationModel } from "../../models";
import { alertDialog } from "../../sweetAlert2/Helper.js";
import { useAuth } from "../../contexts/AuthContext";

const SIMILARITY_THRESHOLD = 0.6;

const normalizeText = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const onlyDigits = (value) =>
  typeof value === "string" ? value.replace(/\D+/g, "") : "";

const bigrams = (value) => {
  const text = normalizeText(value);
  if (text.length < 2) return [text];
  const pairs = [];
  for (let i = 0; i < text.length - 1; i += 1) {
    pairs.push(text.slice(i, i + 2));
  }
  return pairs;
};

const diceCoefficient = (a, b) => {
  const aBigrams = bigrams(a);
  const bBigrams = bigrams(b);
  if (!aBigrams.length || !bBigrams.length) return 0;
  let matches = 0;
  const bCopy = [...bBigrams];
  aBigrams.forEach((pair) => {
    const index = bCopy.indexOf(pair);
    if (index > -1) {
      matches += 1;
      bCopy.splice(index, 1);
    }
  });
  return (2 * matches) / (aBigrams.length + bBigrams.length);
};

const levenshteinDistance = (a, b) => {
  const source = normalizeText(a);
  const target = normalizeText(b);
  if (!source.length) return target.length;
  if (!target.length) return source.length;
  const matrix = Array.from({ length: target.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= source.length; j += 1) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= target.length; i += 1) {
    for (let j = 1; j <= source.length; j += 1) {
      if (target[i - 1] === source[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] =
          Math.min(matrix[i - 1][j - 1], matrix[i][j - 1], matrix[i - 1][j]) +
          1;
      }
    }
  }

  return matrix[target.length][source.length];
};

const jaroWinkler = (a, b) => {
  const s = normalizeText(a);
  const t = normalizeText(b);
  if (!s.length || !t.length) return 0;
  const matchDistance = Math.max(0, Math.floor(Math.max(s.length, t.length) / 2) - 1);
  const sMatches = new Array(s.length).fill(false);
  const tMatches = new Array(t.length).fill(false);
  let matches = 0;

  for (let i = 0; i < s.length; i += 1) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, t.length);
    for (let j = start; j < end; j += 1) {
      if (tMatches[j]) continue;
      if (s[i] !== t[j]) continue;
      sMatches[i] = true;
      tMatches[j] = true;
      matches += 1;
      break;
    }
  }

  if (!matches) return 0;

  let transpositions = 0;
  let k = 0;
  for (let i = 0; i < s.length; i += 1) {
    if (!sMatches[i]) continue;
    while (!tMatches[k]) {
      k += 1;
    }
    if (s[i] !== t[k]) {
      transpositions += 1;
    }
    k += 1;
  }

  transpositions /= 2;
  const jaro =
    (matches / s.length +
      matches / t.length +
      (matches - transpositions) / matches) /
    3;

  let prefix = 0;
  const maxPrefix = 4;
  for (let i = 0; i < Math.min(maxPrefix, s.length, t.length); i += 1) {
    if (s[i] === t[i]) {
      prefix += 1;
    } else {
      break;
    }
  }

  return jaro + prefix * 0.1 * (1 - jaro);
};

const tokenOverlap = (a, b) => {
  const tokensA = new Set(normalizeText(a).split(/\s+/).filter(Boolean));
  const tokensB = new Set(normalizeText(b).split(/\s+/).filter(Boolean));
  if (!tokensA.size || !tokensB.size) return 0;
  let intersection = 0;
  tokensA.forEach((token) => {
    if (tokensB.has(token)) {
      intersection += 1;
    }
  });
  const union = new Set([...tokensA, ...tokensB]).size;
  return intersection / union;
};

const compositeSimilarity = (a, b) => {
  if (!a || !b) return 0;
  const levBase = Math.max(a.length, b.length) || 1;
  const lev = 1 - levenshteinDistance(a, b) / levBase;
  const dice = diceCoefficient(a, b);
  const jaro = jaroWinkler(a, b);
  const overlap = tokenOverlap(a, b);
  const weighted = lev * 0.35 + dice * 0.25 + jaro * 0.25 + overlap * 0.15;
  return Math.max(0, Math.min(1, weighted));
};

const phoneSimilarity = (a, b) => {
  const digitsA = onlyDigits(a || "");
  const digitsB = onlyDigits(b || "");
  if (!digitsA.length || !digitsB.length) return 0;
  if (digitsA === digitsB) return 1;
  const minLen = Math.min(digitsA.length, digitsB.length);
  const prefixMatch = digitsA.slice(0, minLen) === digitsB.slice(0, minLen);
  if (prefixMatch) {
    return minLen / Math.max(digitsA.length, digitsB.length);
  }
  const lev = 1 -
    levenshteinDistance(digitsA, digitsB) /
    (Math.max(digitsA.length, digitsB.length) || 1);
  return lev;
};

const computeEmployeeScore = (employee, terms) => {
  if (!employee || !terms.length) return 0;
  const safeTerms = terms.map((term) => normalizeText(term)).filter(Boolean);
  if (!safeTerms.length) return 0;
  const bestScoreFor = (value, scorer = compositeSimilarity) => {
    if (!value) return 0;
    const normalizedValue = normalizeText(value);
    if (!normalizedValue) return 0;
    return safeTerms.reduce(
      (best, term) => Math.max(best, scorer(normalizedValue, term)),
      0
    );
  };

  const nameScore = bestScoreFor(employee.name);
  const emailScore = bestScoreFor(employee.email);
  const addressScore = bestScoreFor(employee.address);
  const descriptionScore = bestScoreFor(employee.description);
  const phoneScore = bestScoreFor(employee.phoneNumber, phoneSimilarity);
  const directEmailMatch = safeTerms.includes(normalizeText(employee.email));

  const weighted =
    nameScore * 0.4 +
    emailScore * 0.25 +
    phoneScore * 0.2 +
    addressScore * 0.1 +
    descriptionScore * 0.05;

  const bonus = directEmailMatch ? 0.1 : 0;
  return Math.max(0, Math.min(1, weighted + bonus));
};

const AddPackage = () => {
  const [activeMode, setActiveMode] = useState("camera");
  const [imgSrc, setImgSrc] = useState(null);
  const webcamRef = useRef(null);
  const fileInputRef = useRef(null);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [placementOption, setPlacementOption] = useState("locker");
  const [stations, setStations] = useState([]);
  const [selectedStationId, setSelectedStationId] = useState("");
  const [lockers, setLockers] = useState([]);
  const [lockersLoading, setLockersLoading] = useState(false);
  const [lockersError, setLockersError] = useState("");
  const [selectedLockerId, setSelectedLockerId] = useState(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState("");
  const [scanResult, setScanResult] = useState(null);
  const [scanPayload, setScanPayload] = useState(null);
  const [scanDialogOpen, setScanDialogOpen] = useState(false);
  const [scanRecipient, setScanRecipient] = useState("");
  const [employees, setEmployees] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [employeesError, setEmployeesError] = useState("");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
  const [manualEmployeeSelection, setManualEmployeeSelection] = useState(false);
  const [extractedExpanded, setExtractedExpanded] = useState(false);
  const [refreshLockersTrigger, setRefreshLockersTrigger] = useState(0);
  const { user } = useAuth();
  const apiBaseUrl = (
    import.meta.env.VITE_API_URL || "http://localhost:8080"
  ).replace(/\/$/, "");

  const [formData, setFormData] = useState({
    trackingId: "",
    courier: "",
    recipientName: "",
    recipientEmail: "",
  });

  const [submitStatus, setSubmitStatus] = useState({
    loading: false,
    error: null,
    success: null,
  });

  const [scanSaveStatus, setScanSaveStatus] = useState({
    loading: false,
    error: null,
    success: null,
  });
  const [floatingNotice, setFloatingNotice] = useState(null);

  const selectedEmployee = useMemo(
    () => employees.find((employee) => employee.id === selectedEmployeeId) || null,
    [employees, selectedEmployeeId]
  );

  const resetScanSaveStatus = useCallback(() => {
    setScanSaveStatus({ loading: false, error: null, success: null });
  }, []);

  const showFloatingNotice = useCallback(({ message, type = "success" }) => {
    setFloatingNotice({ id: Date.now(), message, type, leaving: false });
  }, []);

  const startFloatingNoticeExit = useCallback(() => {
    setFloatingNotice((prev) => {
      if (!prev || prev.leaving) return prev;
      return { ...prev, leaving: true };
    });
  }, []);

  const dismissFloatingNotice = useCallback(() => {
    startFloatingNoticeExit();
  }, [startFloatingNoticeExit]);

  useEffect(() => {
    if (!selectedEmployee) return;
    setFormData((prev) => ({
      ...prev,
      recipientName: selectedEmployee.name || prev.recipientName,
      recipientEmail: selectedEmployee.email || prev.recipientEmail,
    }));
  }, [selectedEmployee]);

  useEffect(() => {
    if (!scanDialogOpen) {
      resetScanSaveStatus();
    }
  }, [resetScanSaveStatus, scanDialogOpen]);

  useEffect(() => {
    if (!floatingNotice || floatingNotice.leaving) return undefined;
    const timer = setTimeout(() => {
      startFloatingNoticeExit();
    }, 5000);
    return () => clearTimeout(timer);
  }, [floatingNotice, startFloatingNoticeExit]);

  useEffect(() => {
    if (!floatingNotice || !floatingNotice.leaving) return undefined;
    const timer = setTimeout(() => {
      setFloatingNotice(null);
    }, 300);
    return () => clearTimeout(timer);
  }, [floatingNotice]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    setSubmitStatus({ loading: true, error: null, success: null });

    if (placementOption === "locker" && !selectedLockerId) {
      setSubmitStatus({
        loading: false,
        error: "Please select a locker.",
        success: null,
      });
      return;
    }

    let token;
    try {
      if (user) {
        token = await user.getIdToken();
      }
    } catch (e) {
      console.error("Error getting token", e);
    }

    if (!token) {
      setSubmitStatus({
        loading: false,
        error: "No authentication token found. Please login first.",
        success: null,
      });
      return;
    }

    const recipientDetails = selectedEmployee
      ? {
        name: selectedEmployee.name || formData.recipientName,
        email: selectedEmployee.email || formData.recipientEmail,
        phone: selectedEmployee.phoneNumber || "0000000000",
      }
      : {
        name: formData.recipientName,
        email: formData.recipientEmail,
        phone: "0000000000",
      };

    const requestBody = {
      trackingId: formData.trackingId,
      courier: formData.courier,
      recipient: recipientDetails,
      dimensionsCm: {
        length: 10,
        width: 10,
        height: 10,
      },
      preferredLockerId: placementOption === "locker" ? selectedLockerId : null,
      stationID: selectedStationId
    };

    try {
      const response = await axios.post(
        `${apiBaseUrl}/v1/packages/manual`,
        requestBody,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      console.log("Backend response:", response.data);

      setSubmitStatus({
        loading: false,
        error: null,
        success: `Success! Package saved.`
      });

      setFormData({ trackingId: '', courier: '', recipientName: '', recipientEmail: '' });

      setRefreshLockersTrigger(prev => prev + 1);
      setSelectedLockerId(null);

    } catch (error) {
      console.error("Error creating package:", error);
      const errorMsg =
        error.response?.data?.message ||
        error.message ||
        "Something went wrong.";
      setSubmitStatus({
        loading: false,
        error: errorMsg,
        success: null,
      });
    }
  };

  const parseScanPayload = (apiResponse) => {
    if (!apiResponse || typeof apiResponse !== "object") return null;
    const payload = apiResponse.payload ?? apiResponse;
    let raw = payload.rawJson || payload.rawJSON || null;
    let rawObject = null;
    if (typeof raw === "string") {
      try {
        rawObject = JSON.parse(raw);
      } catch {
        rawObject = null;
      }
    }

    const toSnake = (key) => key.replace(/([A-Z])/g, "_$1").toLowerCase();
    const getValue = (key) => {
      const candidates = [key, toSnake(key)];
      for (const candidate of candidates) {
        if (payload[candidate] !== undefined && payload[candidate] !== null) {
          return payload[candidate];
        }
      }
      if (rawObject) {
        for (const candidate of candidates) {
          if (
            rawObject[candidate] !== undefined &&
            rawObject[candidate] !== null
          ) {
            return rawObject[candidate];
          }
        }
      }
      return null;
    };

    return {
      packageId: getValue("packageId"),
      firstName: getValue("firstName"),
      lastName: getValue("lastName"),
      fullName: getValue("fullName"),
      abbreviatedName: getValue("abbreviatedName"),
      homeAddress: getValue("homeAddress"),
      phoneCountry: getValue("phoneCountry"),
      phoneNumber: getValue("phoneNumber"),
      email: getValue("email"),
    };
  };

  useEffect(() => {
    let isMounted = true;
    getDocs(collection(db, ...FirestorePaths.stations()))
      .then((snapshot) => {
        if (!isMounted) return;
        const stationList = snapshot.docs
          .map((docSnap) => StationModel.fromFirestore(docSnap))
          .sort((a, b) => a.createdOn.toDate() - b.createdOn.toDate());
        setStations(stationList);
        if (stationList.length) {
          setSelectedStationId((current) => current || stationList[0].id);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        alertDialog({
          text: "Stations couldn’t be loaded. Please refresh or try again later.",
        });
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (placementOption !== "locker") {
      setLockers([]);
      setSelectedLockerId(null);
      setLockersError("");
      return;
    }

    if (!selectedStationId) {
      setLockers([]);
      setSelectedLockerId(null);
      setLockersError("");
      return;
    }

    let isMounted = true;
    setLockersLoading(true);
    setLockersError("");

    getDocs(collection(db, ...FirestorePaths.stationLockers(selectedStationId)))
      .then((snapshot) => {
        if (!isMounted) return;
        const lockerList = snapshot.docs
          .map((docSnap) => LockerModel.fromFirestore(docSnap))
          .sort((a, b) => a.lockerNumber - b.lockerNumber);
        setLockers(lockerList);
        const firstAvailable = lockerList.find((locker) => locker.isAvailable);
        setSelectedLockerId(firstAvailable?.id ?? null);
        if (!lockerList.length) {
          setLockersError("No lockers found for this station.");
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setLockers([]);
        setSelectedLockerId(null);
        setLockersError("Lockers couldn’t be loaded. Please try again.");
      })
      .finally(() => {
        if (isMounted) {
          setLockersLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [placementOption, selectedStationId, refreshLockersTrigger]);

  useEffect(() => {
    if (!user) {
      setEmployees([]);
      return;
    }

    let isMounted = true;
    const loadEmployees = async () => {
      setEmployeesLoading(true);
      setEmployeesError("");
      try {
        const token = await user.getIdToken();
        const response = await fetch(`${apiBaseUrl}/v1/employees`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Unable to load employee directory.");
        }

        const data = await response.json();
        const payload = Array.isArray(data?.payload) ? data.payload : [];
        if (isMounted) {
          setEmployees(payload);
        }
      } catch (error) {
        if (!isMounted) return;
        setEmployees([]);
        setEmployeesError(error.message || "Employee search unavailable.");
      } finally {
        if (isMounted) {
          setEmployeesLoading(false);
        }
      }
    };

    loadEmployees();

    return () => {
      isMounted = false;
    };
  }, [apiBaseUrl, user]);

  const capture = useCallback(() => {
    if (!webcamRef.current) return;
    const imageSrc = webcamRef.current.getScreenshot();
    if (imageSrc) {
      const image = new Image();
      image.src = imageSrc;
      image.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext("2d");
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(image, 0, 0);
        setImgSrc(canvas.toDataURL("image/jpeg"));
      };
    }
  }, []);

  const retake = () => {
    setImgSrc(null);
    setScanError("");
    setScanResult(null);
    setScanPayload(null);
    setScanDialogOpen(false);
    setScanRecipient("");
    setSelectedEmployeeId(null);
    setManualEmployeeSelection(false);
    setExtractedExpanded(false);
    resetScanSaveStatus();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const formatLockerStatus = (status) => {
    if (!status) return "Unknown";
    return status
      .toLowerCase()
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  };

  const formatPhone = (country, number) => {
    const countryStr = country ? `${country}`.trim() : "";
    const numberStr = number ? `${number}`.trim() : "";
    if (!countryStr && !numberStr) return "";
    if (!numberStr) return countryStr;
    if (!countryStr) return numberStr;

    const hasOnlyDigits = /^\d+$/.test(countryStr);
    const prefix = hasOnlyDigits ? `+${countryStr}` : countryStr;
    return `${prefix} ${numberStr}`.trim();
  };

  const handleStationSelect = (stationId) => {
    setSelectedStationId(stationId);
    resetScanSaveStatus();
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setScanError("Please select an image file (jpg, png, etc.).");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        setImgSrc(reader.result);
        setScanError("");
        setScanResult(null);
        setScanPayload(null);
        setScanDialogOpen(false);
        resetScanSaveStatus();
      } else {
        setScanError(
          "Unable to read the selected file. Please try another image."
        );
      }
    };
    reader.onerror = () => {
      setScanError(
        "Unable to read the selected file. Please try another image."
      );
    };
    reader.readAsDataURL(file);
  };

  const handleScan = async () => {
    if (!imgSrc) return;
    if (!user) {
      alertDialog({ text: "You must be signed in to scan labels." });
      return;
    }

    resetScanSaveStatus();
    setScanPayload(null);

    const imageBase64 = imgSrc.split(",")[1];
    if (!imageBase64) {
      setScanError(
        "Failed to read captured image. Please retake and try again."
      );
      return;
    }

    try {
      setScanLoading(true);
      setScanError("");
      const token = await user.getIdToken();
      const response = await fetch(`${apiBaseUrl}/v1/scan/ai`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ imageBase64 }),
      });

      if (!response.ok) {
        let errorMessage = "Label scan failed. Please try again.";
        try {
          const errorBody = await response.json();
          errorMessage = errorBody?.message || errorMessage;
        } catch {
          // ignore parsing errors
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();
      const normalized = parseScanPayload(data);
      setManualEmployeeSelection(false);
      setSelectedEmployeeId(null);
      setExtractedExpanded(false);
      setScanResult(normalized ?? null);
      setScanPayload(data?.payload ?? data ?? null);
      setScanRecipient("");
      setScanDialogOpen(true);
    } catch (error) {
      setScanError(error.message ?? "Unable to scan label at the moment.");
    } finally {
      setScanLoading(false);
    }
  };

  const closeScanDialog = () => {
    setScanDialogOpen(false);
    setExtractedExpanded(false);
    resetScanSaveStatus();
  };

  const handleScanSave = async () => {
    const payload = scanPayload || scanResult;
    if (!payload) {
      setScanSaveStatus({
        loading: false,
        error: "No scan data found. Please run the AI scan again.",
        success: null,
      });
      return;
    }

    if (!selectedStationId) {
      setScanSaveStatus({
        loading: false,
        error: "Select a station before saving.",
        success: null,
      });
      return;
    }

    if (!selectedEmployeeId) {
      setScanSaveStatus({
        loading: false,
        error: "Choose an employee before saving.",
        success: null,
      });
      return;
    }

    if (!user) {
      setScanSaveStatus({
        loading: false,
        error: "You must be signed in to save packages.",
        success: null,
      });
      return;
    }

    setScanSaveStatus({ loading: true, error: null, success: null });

    let token = null;
    try {
      token = await user.getIdToken();
    } catch (error) {
      console.error("Error getting token", error);
    }

    if (!token) {
      setScanSaveStatus({
        loading: false,
        error: "Authentication failed. Please login again.",
        success: null,
      });
      return;
    }

    try {
      await axios.post(
        `${apiBaseUrl}/v1/packages`,
        {
          stationID: selectedStationId,
          employeeID: selectedEmployeeId,
          scanResponse: payload,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      setScanSaveStatus({ loading: false, error: null, success: null });
      showFloatingNotice({ message: "Package saved successfully." });
      closeScanDialog();
    } catch (error) {
      const errorMsg =
        error.response?.data?.message ||
        error.message ||
        "Failed to save package. Please try again.";
      setScanSaveStatus({ loading: false, error: errorMsg, success: null });
    }
  };

  const extractedFields = [
    { label: "Package ID", value: scanResult?.packageId },
    { label: "Full Name", value: scanResult?.fullName },
    { label: "Abbreviated Name", value: scanResult?.abbreviatedName },
    { label: "Home Address", value: scanResult?.homeAddress },
    {
      label: "Phone",
      value: formatPhone(scanResult?.phoneCountry, scanResult?.phoneNumber),
    },
    { label: "Email", value: scanResult?.email },
  ].filter(({ value }) => value);

  const autoEmployeeTerms = useMemo(() => {
    if (!scanResult) return [];
    return [
      scanResult.fullName,
      scanResult.abbreviatedName,
      scanResult.email,
      scanResult.homeAddress,
      scanResult.packageId,
      scanResult.phoneNumber,
      scanResult.phoneCountry,
      formatPhone(scanResult?.phoneCountry, scanResult?.phoneNumber),
    ].filter((value) => typeof value === "string" && value.trim().length);
  }, [scanResult]);

  const manualEmployeeTerms = useMemo(() => {
    const trimmed = scanRecipient.trim();
    return trimmed.length ? [trimmed] : [];
  }, [scanRecipient]);

  const activeEmployeeTerms =
    manualEmployeeTerms.length > 0 ? manualEmployeeTerms : autoEmployeeTerms;

  const scoredEmployees = useMemo(() => {
    if (!employees.length) return [];
    if (!activeEmployeeTerms.length) {
      return [...employees]
        .map((employee) => ({ ...employee, score: 0 }))
        .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    }

    return employees
      .map((employee) => ({
        ...employee,
        score: computeEmployeeScore(employee, activeEmployeeTerms),
      }))
      .sort((a, b) => b.score - a.score);
  }, [activeEmployeeTerms, employees]);

  const topEmployeeMatch = scoredEmployees[0];
  const hasConfidentMatch =
    topEmployeeMatch && topEmployeeMatch.score >= SIMILARITY_THRESHOLD;

  useEffect(() => {
    if (!scanDialogOpen) return;
    if (manualEmployeeSelection) return;
    if (!scoredEmployees.length) {
      setSelectedEmployeeId(null);
      return;
    }

    if (hasConfidentMatch) {
      setSelectedEmployeeId(topEmployeeMatch.id);
    } else {
      setSelectedEmployeeId(null);
    }
  }, [
    hasConfidentMatch,
    manualEmployeeSelection,
    scanDialogOpen,
    scoredEmployees,
    topEmployeeMatch,
  ]);

  const handleEmployeeSelect = (employeeId) => {
    setSelectedEmployeeId(employeeId);
    setManualEmployeeSelection(true);
    resetScanSaveStatus();
  };

  const handleScanDirectorySearch = (value) => {
    setScanRecipient(value);
    setManualEmployeeSelection(false);
    resetScanSaveStatus();
  };

  const shouldShowScanSave = Boolean(scanResult);
  const canSaveScan = Boolean(
    scanResult &&
    selectedStationId &&
    selectedEmployeeId &&
    !scanSaveStatus.loading
  );
  const scanStatusMessage = scanSaveStatus.error;

  return (
    <>
      <Header name="Add Package" />

      <main className="add-package-content">
        <div className="mode-switcher">
          <button
            className={`mode-btn ${activeMode === "camera" ? "active" : ""}`}
            onClick={() => setActiveMode("camera")}
          >
            Camera Scan
          </button>
          <button
            className={`mode-btn ${activeMode === "manual" ? "active" : ""}`}
            onClick={() => setActiveMode("manual")}
          >
            Manual Entry
          </button>
        </div>

        {activeMode === "camera" && (
          <div className="camera-container">
            <div className="camera-view-wrapper">
              <div className="camera-view">
                {imgSrc ? (
                  <img src={imgSrc} alt="Screenshot" className="webcam-feed" />
                ) : (
                  <Webcam
                    audio={false}
                    ref={webcamRef}
                    screenshotFormat="image/jpeg"
                    mirrored={true}
                    className="webcam-feed"
                  />
                )}

                {!imgSrc && (
                  <>
                    <div className="corner top-left"></div>
                    <div className="corner top-right"></div>
                    <div className="corner bottom-left"></div>
                    <div className="corner bottom-right"></div>
                  </>
                )}
              </div>

              {!imgSrc && (
                <p className="instruction-text">
                  Position the package
                  <br />
                  label inside the frame
                </p>
              )}
            </div>

            <div className="camera-controls">
              {imgSrc ? (
                <>
                  <button className="control-btn" onClick={retake}>
                    Retake
                  </button>
                  <button
                    className="control-btn primary"
                    onClick={handleScan}
                    disabled={scanLoading}
                  >
                    {scanLoading ? "Scanning…" : "Confirm & Continue"}
                  </button>
                  <button
                    type="button"
                    className="control-btn secondary"
                    onClick={handleUploadClick}
                  >
                    Upload Photo
                  </button>
                </>
              ) : (
                <>
                  <button className="shutter-btn" onClick={capture}></button>
                  <button
                    type="button"
                    className="control-btn secondary"
                    onClick={handleUploadClick}
                  >
                    Upload Photo
                  </button>
                </>
              )}
            </div>
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              className="file-input-hidden"
              onChange={handleFileChange}
            />
            {scanError && <p className="scan-error-text">{scanError}</p>}
          </div>
        )}

        {activeMode === "manual" && (
          <div className="manual-entry-form">
            <div className="form-section">
              <label className="form-label">Tracking ID</label>
              <input
                type="text"
                name="trackingId"
                className="form-input"
                placeholder="Ex: 1Z999..."
                value={formData.trackingId}
                onChange={handleInputChange}
              />
            </div>

            <div className="form-section">
              <label className="form-label">Courier</label>
              <input
                type="text"
                name="courier"
                className="form-input"
                placeholder="Ex: DHL"
                value={formData.courier}
                onChange={handleInputChange}
              />
            </div>

            <div className="form-section">
              <label className="form-label">Recipient Name</label>
              <input
                type="text"
                name="recipientName"
                className="form-input"
                placeholder="Ex: John"
                value={formData.recipientName}
                onChange={handleInputChange}
              />
            </div>

            <div className="form-section">
              <label className="form-label">Recipient Email</label>
              <input
                type="email"
                name="recipientEmail"
                className="form-input"
                placeholder="Ex: email@test.com"
                value={formData.recipientEmail}
                onChange={handleInputChange}
              />
            </div>

            <div className="form-section">
              <label className="form-label">Package Placement</label>
              <div className="placement-options">
                <div
                  className={`placement-option ${placementOption === "locker" ? "active" : ""
                    }`}
                  onClick={() => setPlacementOption("locker")}
                >
                  <div className="radio-dot"></div>
                  <span>Select a Locker</span>
                </div>
                <div
                  className={`placement-option ${placementOption === "storage" ? "active" : ""
                    }`}
                  onClick={() => setPlacementOption("storage")}
                >
                  <div className="radio-dot"></div>
                  <span>Place in Storage Room</span>
                </div>
              </div>
            </div>

            {placementOption === "locker" && (
              <>
                <div className="form-section">
                  <label className="form-label">Select Station</label>
                  <select
                    className="form-input"
                    value={selectedStationId}
                    onChange={(e) => handleStationSelect(e.target.value)}
                    disabled={!stations.length}
                  >
                    {!selectedStationId && (
                      <option value="" disabled>
                        {stations.length
                          ? "Select a station"
                          : "No stations found"}
                      </option>
                    )}
                    {stations.map((station) => (
                      <option key={station.id} value={station.id}>
                        {station.number ?? station.name ?? station.id}
                      </option>
                    ))}
                  </select>
                </div>

                {lockersLoading ? (
                  <p className="locker-info-text">Loading lockers…</p>
                ) : (
                  <div className="locker-grid">
                    {lockers.map((locker) => {
                      const statusClass =
                        locker.lockerStatus?.toLowerCase() || "unknown";
                      return (
                        <button
                          key={locker.id}
                          className={`locker-btn ${statusClass} ${selectedLockerId === locker.id ? "selected" : ""
                            }`}
                          onClick={() => setSelectedLockerId(locker.id)}
                          disabled={!locker.isAvailable}
                        >
                          <span className="locker-name">
                            {locker.lockerNumber ?? locker.id}
                          </span>
                          <span className="locker-status">
                            {formatLockerStatus(locker.lockerStatus)}
                          </span>
                        </button>
                      );
                    })}

                    {!lockers.length && !lockersError && (
                      <div className="locker-empty-state">
                        No lockers available for this station.
                      </div>
                    )}
                  </div>
                )}

                {lockersError && (
                  <p className="locker-info-text error">{lockersError}</p>
                )}
              </>
            )}

            {submitStatus.error && (
              <p className="locker-info-text error" style={{ color: "red" }}>
                {submitStatus.error}
              </p>
            )}
            {submitStatus.success && (
              <p className="locker-info-text" style={{ color: "green" }}>
                {submitStatus.success}
              </p>
            )}

            <button
              className="confirm-btn"
              onClick={handleSubmit}
              disabled={submitStatus.loading}
            >
              {submitStatus.loading ? "Processing..." : "Confirm & Add Package"}
            </button>
          </div>
        )}
      </main>

      {scanDialogOpen && (
        <div className="scan-dialog-backdrop" role="dialog" aria-modal="true">
          <div className="scan-dialog">
            <div className="scan-dialog-header">
              <h3>Package Recipient</h3>
              <button
                className="dialog-close"
                onClick={closeScanDialog}
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>
            <div className="scan-dialog-body">
              <div className="form-section">
                <label className="form-label">Assign Station</label>
                <select
                  className="form-input"
                  value={selectedStationId}
                  onChange={(e) => handleStationSelect(e.target.value)}
                  disabled={!stations.length}
                >
                  {!selectedStationId && (
                    <option value="" disabled>
                      {stations.length ? "Select a station" : "Loading stations"}
                    </option>
                  )}
                  {stations.map((station) => (
                    <option key={station.id} value={station.id}>
                      {station.number ?? station.name ?? station.id}
                    </option>
                  ))}
                </select>
                {!stations.length && (
                  <p className="helper-text">Stations are still loading…</p>
                )}
              </div>

              <div className="employee-selection">
                <div className="form-section">
                  <label className="form-label">Select Employee</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Search by name, email, address, or phone"
                    value={scanRecipient}
                    onChange={(e) => handleScanDirectorySearch(e.target.value)}
                  />
                  <p className="helper-text">
                    {manualEmployeeTerms.length
                      ? "Filtering the directory with your query."
                      : "Using AI label data to auto-suggest the closest match."}
                  </p>
                </div>

                <div className="employee-results">
                  {employeesLoading ? (
                    <p className="helper-text">Loading employee directory…</p>
                  ) : employeesError ? (
                    <p className="helper-text error-text">{employeesError}</p>
                  ) : (
                    <>
                      <div
                        className={`match-banner ${hasConfidentMatch ? "success" : "warning"
                          }`}
                      >
                        {hasConfidentMatch ? (
                          <>
                            Suggested match:
                            <strong> {topEmployeeMatch?.name}</strong> (
                            {Math.round((topEmployeeMatch?.score || 0) * 100)}%
                            similarity)
                          </>
                        ) : (
                          <>
                            No match passed {Math.round(SIMILARITY_THRESHOLD * 100)}%
                            similarity. Please choose manually.
                          </>
                        )}
                      </div>
                      {selectedEmployee && (
                        <p className="selected-employee-pill">
                          Selected: {selectedEmployee.name}
                        </p>
                      )}
                      <div className="employee-list-wrapper">
                        {scoredEmployees.length ? (
                          <ul className="employee-list">
                            {scoredEmployees.map((employee) => (
                              <li key={employee.id}>
                                <button
                                  type="button"
                                  className={`employee-card ${selectedEmployeeId === employee.id ? "selected" : ""
                                    }`}
                                  onClick={() => handleEmployeeSelect(employee.id)}
                                >
                                  <div className="employee-card-header">
                                    <span className="employee-name">
                                      {employee.name || "Unknown employee"}
                                    </span>
                                    <span className="employee-score-chip">
                                      {Math.round((employee.score || 0) * 100)}%
                                    </span>
                                  </div>
                                  {employee.email && (
                                    <div className="employee-meta">{employee.email}</div>
                                  )}
                                  {employee.phoneNumber && (
                                    <div className="employee-meta">
                                      {employee.phoneNumber}
                                    </div>
                                  )}
                                  {employee.address && (
                                    <div className="employee-meta">{employee.address}</div>
                                  )}
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="helper-text">
                            Directory loaded but no matches found yet.
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div
                className={`extracted-section ${extractedExpanded ? "expanded" : "collapsed"
                  }`}
              >
                <button
                  type="button"
                  className="extracted-toggle"
                  onClick={() => setExtractedExpanded((prev) => !prev)}
                  aria-expanded={extractedExpanded}
                >
                  <div>
                    <h4>AI Extracted Fields</h4>
                    <span className="extracted-count">
                      {extractedFields.length} captured
                    </span>
                  </div>
                  <span className="toggle-icon">
                    {extractedExpanded ? "-" : "+"}
                  </span>
                </button>
                <div className="extracted-body">
                  {extractedFields.length ? (
                    <ul>
                      {extractedFields.map(({ label, value }) => (
                        <li key={label}>
                          <span className="field-label">{label}:</span>
                          <span>{value}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="helper-text">
                      No additional details were captured from this label.
                    </p>
                  )}
                </div>
              </div>
            </div>
            {scanStatusMessage && (
              <div
                className="scan-snackbar error"
                role="alert"
              >
                {scanStatusMessage}
              </div>
            )}
            <div className="scan-dialog-footer">
              {shouldShowScanSave && (
                <button
                  className="control-btn primary scan-save-btn"
                  onClick={handleScanSave}
                  disabled={!canSaveScan}
                >
                  {scanSaveStatus.loading ? "Saving..." : "Save Package"}
                </button>
              )}
              <button className="control-btn" onClick={closeScanDialog}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {floatingNotice && (
        <div
          className={`floating-notice ${floatingNotice.type} ${floatingNotice.leaving ? "leaving" : ""}`}
          role={floatingNotice.type === "error" ? "alert" : "status"}
        >
          <span>{floatingNotice.message}</span>
          <button
            type="button"
            className="floating-notice-close"
            onClick={dismissFloatingNotice}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
};

export default AddPackage;