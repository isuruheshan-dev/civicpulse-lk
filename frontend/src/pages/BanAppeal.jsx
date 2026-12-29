import {apiFetch} from '../lib/session.js';
import { useState } from "react";
import { Link } from "react-router-dom";
import "./BanAppeal.css";
import AuthLayout from "../components/AuthLayout";

const API = (import.meta.env.VITE_API_ORIGIN || "http://localhost:5000").replace(/\/$/,"")+"/api/appeals";

export default function BanAppeal() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [statusResult, setStatusResult] = useState(null);

  const request = async (path, data) => {
    const response = await apiFetch(`${API}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || `Request failed (${response.status})`);
    return result;
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setStatusResult(null);
    if (message.trim().length < 50 || message.trim().length > 2000) {
      setError("Your appeal must be between 50 and 2000 characters.");
      return;
    }
    setBusy(true);
    try {
      const result = await request("/", { email, password, message: message.trim() });
      setNotice(result.message || "Appeal submitted. An administrator will review it.");
      setMessage("");
      setPassword(""); // Don't store credentials in localStorage or in the URL.
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const checkStatus = async () => {
    setError("");
    setNotice("");
    setStatusResult(null);
    setBusy(true);
    try {
      const result = await request("/status", { email, password });
      setStatusResult(result);
      setPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout mode="appeal">
      <div className="appeal-panel">
        <p className="appeal-eyebrow">CivicPulse LK · Account review</p>
        <h1>Appeal an account ban</h1>
        <p>
          If you believe your account was banned unfairly, or you want to explain
          what happened, you may ask an administrator to review the decision.
          You do not have to admit wrongdoing to submit an appeal.
        </p>
        <p className="appeal-note">Use the email and password of your banned account. This does not log you in.</p>

        {error && <p className="appeal-error" role="alert">{error}</p>}
        {notice && <p className="appeal-success" role="status">{notice}</p>}
        {statusResult && (
          <div className="appeal-status" role="status">
            <strong>Account: {statusResult.is_banned ? "Banned" : "Active"}</strong>
            {statusResult.is_banned && statusResult.ban_reason && <p>Ban reason: {statusResult.ban_reason}</p>}
            <p>
              {statusResult.is_banned ? "Appeal for this ban: " : "Most recent appeal: "}
              {statusResult.appeal?.status || "None submitted"}
            </p>
            {statusResult.is_banned && !statusResult.appeal && (
              <p>This is a new ban incident. You can submit a new appeal now, even if an earlier appeal was approved recently.</p>
            )}
            {statusResult.next_appeal_at && (
              <p>You can appeal again for this ban after {new Date(statusResult.next_appeal_at).toLocaleString()}.</p>
            )}
            {statusResult.appeal?.status === "pending" && (
              <p>Your appeal for this ban is awaiting administrator review.</p>
            )}
            {statusResult.appeal?.admin_response && (
              <p>Administrator's response: {statusResult.appeal.admin_response}</p>
            )}
            {statusResult.appeal?.reviewed_at && (
              <p>Reviewed: {new Date(statusResult.appeal.reviewed_at).toLocaleString()}</p>
            )}
          </div>
        )}

        <form onSubmit={submit} className="appeal-form">
          <label htmlFor="appeal-email">Account email</label>
          <input id="appeal-email" type="email" autoComplete="email" required
            value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} />

          <label htmlFor="appeal-password">Account password</label>
          <input id="appeal-password" type="password" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} />

          <label htmlFor="appeal-message">Your explanation</label>
          <textarea id="appeal-message" rows={7} minLength={50} maxLength={2000}
            value={message} onChange={(e) => setMessage(e.target.value)}
            placeholder="Explain what happened, why you think the decision should be reconsidered, or what you will do differently."
            required />
          <small>{message.trim().length} / 2000 characters · Minimum 50</small>

          <div className="appeal-buttons">
            <button type="submit" disabled={busy}>Submit appeal</button>
            <button type="button" disabled={busy} className="appeal-secondary" onClick={checkStatus}>
              Check appeal status
            </button>
          </div>
        </form>
        <Link to="/login">Back to login</Link>
      </div>
    </AuthLayout>
  );
}
