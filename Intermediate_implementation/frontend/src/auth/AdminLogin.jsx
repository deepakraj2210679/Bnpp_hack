import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "./authProvider";
import logo1 from "../assets/nouuu.png";
import "./LoginPage.css";

const LoginPage = () => {
  const Navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { loginAction } = useAuth();

  const actionSubmit = async (e) => {
    e.preventDefault();
    const data = { email, password };
    loginAction(data);
  };

  return (
    <div className="login-page-container">
      {/* Demo Login Info at top-right */}
      <div className="demo-login">
        <p className="font-semibold">Demo Login:</p>
        <p>Username: <code>noqu@gmail.com</code></p>
        <p>Password: <code>noqu</code></p>
      </div>

      <div className="login-container">
        <div className="login-card">
          <div className="login-logo">
            <img src={logo1} alt="Logo" />
            <h2>Login</h2>
          </div>

          <form onSubmit={actionSubmit} className="login-form">
            <div>
              <label>Email</label>
              <input
                type="email"
                required
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label>Password</label>
              <input
                type="password"
                required
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="forgot-password">
              <button type="button" onClick={() => Navigate("/Email")}>
                Forgot Password?
              </button>
            </div>

            <button type="submit" className="login-btn">
              Login
            </button>
          </form>

          <p className="login-footer">
            Don&apos;t have an account? <span>Contact Admin</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export { LoginPage };
