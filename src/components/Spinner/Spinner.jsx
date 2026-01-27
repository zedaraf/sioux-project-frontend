import React from 'react'
import './Spinner.css'

const Spinner = ({ size = 48 }) => {
    return (
        <div className="spinner-wrap" style={{ height: size }}>
            <div className="spinner" style={{ width: size, height: size }} />
        </div>
    )
}

export default Spinner
