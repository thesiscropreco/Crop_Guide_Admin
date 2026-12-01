import React, { useState } from "react";
import "../css/Adminlog.css";
import Logo from "../images/logoOnly.png";
import Background from "../images/fa.jpg";
import { useNavigate } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth_admin } from "../config/firebase-config";

const getLoginErrorMessage = (code) => {
  switch (code) {
    case "auth/invalid-email":
      return "Pakisuri ang email address.";
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Hindi tumugma ang email o password. Tiyaking tama ang account sa Firebase Authentication ng CropGuide project.";
    case "auth/user-disabled":
      return "Naka-disable ang account na ito. I-enable ito sa Firebase Authentication.";
    case "auth/too-many-requests":
      return "Napakaraming pagtatangka. Maghintay muna bago subukan ulit.";
    case "auth/network-request-failed":
      return "Hindi makakonekta sa Firebase. Suriin ang internet connection at subukan ulit.";
    case "auth/operation-not-allowed":
      return "Hindi naka-enable ang Email/Password sign-in sa Firebase Authentication.";
    default:
      return "Hindi nakapag-sign in. Suriin ang Firebase configuration at subukan ulit.";
  }
};

export default function Adminlog() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth_admin, email.trim(), password);
      navigate("/dashboard");
    } catch (err) {
      console.error("Admin sign-in failed:", err?.code || err);
      setError(getLoginErrorMessage(err?.code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrapper" style={{ backgroundImage: `url(${Background})` }}>
      <div className="login-box">
        <div className="logo-container">
          <img src={Logo} alt="FarmTech Logo" className="logo" />
        </div>
        <h1 className="login-title">Administrator Login</h1>
        <p className="login-subtitle">Please enter your credentials to proceed.</p>

        <form onSubmit={handleLogin}>
          <input
            type="email"
            placeholder="Email"
            className="input-field"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={loading}
          />
          <input
            type="password"
            placeholder="Password"
            className="input-field"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={loading}
          />
          <button type="submit" className="login-button" disabled={loading}>
            {loading ? "Logging in..." : "Log In"}
          </button>
        </form>

        {error && <p className="error-message">{error}</p>}
      </div>
    </div>
  );
}
