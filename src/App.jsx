import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import {
  AddPackage,
  PackagePage,
  Login,
  HomeStation,
  CreateStation,
  ReadStation,
  UpdateStation,
  HomeLocker,
  CreateLocker,
  AdminPage,
  HomeExpiredPackage,
  Pickup,
  EmailSimulator,
  RecipientQR,

} from "./pages/index";
import { AuthProvider } from "./contexts/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute";
import AdminRoute from "./components/ProtectedRoute/AdminRoute";

function App() {
  return (
    <>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Login />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/home" element={<HomeLocker />} />
              <Route path="/addpackage" element={<AddPackage />} />
              <Route path="/packages" element={<PackagePage />} />
              <Route path="/pickup" element={<Pickup />} />
              <Route path="/test-qr" element={<EmailSimulator />} />
              <Route path="/my-qr" element={<RecipientQR />} />

              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/stations" element={<HomeStation />} />
                <Route path="/stations/create" element={<CreateStation />} />
                <Route path="/stations/read/:id" element={<ReadStation />} />
                <Route path="/stations/update/:id" element={<UpdateStation />} />
              </Route>

              <Route path="/lockers" element={<HomeLocker />} />
              <Route path="/lockers/create" element={<CreateLocker />} />

              <Route path="/expiredpackages" element={<HomeExpiredPackage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </>
  );
}

export default App;
