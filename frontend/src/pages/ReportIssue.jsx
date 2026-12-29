import {apiFetch} from '../lib/session.js';
import { useEffect, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import { Link } from "react-router-dom";
import IssueLayout from "../components/IssueLayout";
import BrandIcon from "../components/BrandIcon";
import { API_ORIGIN } from "../lib/issueView";

import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const CATEGORIES = [
  { id: 1, name: "Road Damage" },
  { id: 2, name: "Street Lighting" },
  { id: 3, name: "Garbage" },
  { id: 4, name: "Drainage" },
  { id: 5, name: "Water Supply" },
];

const emptyForm = () => ({
  title: "",
  description: "",
  category_id: "",
  priority: "medium",
  latitude: "",
  longitude: "",
});

const looksLikeKeyboardSpam = (text) => {
  const words = text.match(/[A-Za-z]+/g) || [];
  return (
    /(.)\1{4,}/iu.test(text) ||
    /\b(qwerty|asdfgh|zxcvbn|lorem ipsum)\b/i.test(text) ||
    words.some((word) => word.length >= 10 && !/[aeiouy]/i.test(word))
  );
};

const validateForm = (formData, image) => {
  const title = formData.title.trim();
  const description = formData.description.trim();

  if (title.length < 8 || title.length > 100) {
    return "Title must contain 8–100 characters";
  }
  if (description.length < 30 || description.length > 1500) {
    return "Description must contain 30–1500 characters";
  }
  if (description.split(/\s+/).length < 5) {
    return "Description must contain at least 5 words";
  }
  if (looksLikeKeyboardSpam(title) || looksLikeKeyboardSpam(description)) {
    return "Please enter meaningful report information";
  }
  if (!CATEGORIES.some((category) => category.id === Number(formData.category_id))) {
    return "Please select a valid category";
  }
  if (!["low", "medium", "high"].includes(formData.priority)) {
    return "Please select a valid priority";
  }
  if (formData.latitude === "" || formData.longitude === "") {
    return "Please select an issue location on the map";
  }

  const lat = Number(formData.latitude);
  const lng = Number(formData.longitude);
  if (
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    lat < -90 || lat > 90 || lng < -180 || lng > 180
  ) {
    return "Invalid latitude or longitude";
  }
  if (!image) {
    return "Please upload a photo of the issue";
  }
  if (!ACCEPTED_IMAGE_TYPES.includes(image.type)) {
    return "Only JPG, PNG, or WebP photos are allowed";
  }
  if (image.size > MAX_IMAGE_SIZE) {
    return "Photo must be 5 MB or smaller";
  }
  return null;
};

function LocationPicker({ latitude, longitude, hasLocation, setLocation }) {
  useMapEvents({
    click(event) {
      setLocation(event.latlng.lat, event.latlng.lng);
    },
  });
  return hasLocation ? <Marker position={[latitude, longitude]} /> : null;
}

function RecenterMap({ latitude, longitude, hasLocation }) {
  const map = useMap();
  useEffect(() => {
    if (hasLocation) {
      map.setView([latitude, longitude], 16);
    }
  }, [map, latitude, longitude, hasLocation]);
  return null;
}

function ReportIssue() {
  const [formData, setFormData] = useState(emptyForm);
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const fileInputRef = useRef(null);

  const hasLocation = formData.latitude !== "" && formData.longitude !== "";
  const latitude = hasLocation ? Number(formData.latitude) : null;
  const longitude = hasLocation ? Number(formData.longitude) : null;

  // Revoke temporary preview URLs when the photo changes or the page unmounts.
  useEffect(() => {
    if (!image) {
// eslint-disable-next-line react-hooks/set-state-in-effect -- Reset state for an external request or a browser object URL before rendering stale data.
      setImagePreview(null);
      return;
    }
    const previewUrl = URL.createObjectURL(image);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [image]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
    setErrorMessage("");
    setSuccessMessage("");
  };

  const handleImageChange = (event) => {
    const selectedFile = event.target.files?.[0];
    setImage(null);
    setErrorMessage("");
    setSuccessMessage("");

    if (!selectedFile) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(selectedFile.type)) {
      setErrorMessage("Only JPG, PNG, or WebP photos are allowed");
      event.target.value = "";
      return;
    }
    if (selectedFile.size > MAX_IMAGE_SIZE) {
      setErrorMessage("Photo must be 5 MB or smaller");
      event.target.value = "";
      return;
    }
    setImage(selectedFile);
  };

  const setLocation = (lat, lng) => {
    setFormData((current) => ({
      ...current,
      latitude: lat.toFixed(6),
      longitude: lng.toFixed(6),
    }));
    setErrorMessage("");
    setSuccessMessage("");
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setErrorMessage("Geolocation is not supported by your browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => setLocation(position.coords.latitude, position.coords.longitude),
      () => setErrorMessage("Could not get your location. Allow location access, or select on the map."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setErrorMessage("");
    setSuccessMessage("");

    const validationError = validateForm(formData, image);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      setErrorMessage("Please log in before submitting a report");
      return;
    }

    setSubmitting(true);
    try {
      const uploadData = new FormData();
      uploadData.append("category_id", formData.category_id);
      uploadData.append("title", formData.title.trim());
      uploadData.append("description", formData.description.trim());
      uploadData.append("priority", formData.priority);
      uploadData.append("latitude", formData.latitude);
      uploadData.append("longitude", formData.longitude);
      uploadData.append("image", image);

      const response = await apiFetch(`${API_ORIGIN}/api/issues`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: uploadData,
      });
      // Do not manually set Content-Type for FormData: the browser adds the boundary.
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMessage(data.message || `Failed to submit issue (HTTP ${response.status})`);
        return;
      }

      setSuccessMessage("Issue submitted successfully!");
      setFormData(emptyForm());
      setImage(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      console.error("Submit issue error:", error);
      setErrorMessage("Could not reach the server. Check that the backend is running.");
    } finally {
      setSubmitting(false);
    }
  };

  const readiness=[['list','Report details',formData.title.trim().length>=8&&formData.description.trim().length>=30&&formData.description.trim().split(/\s+/).length>=5&&!!formData.category_id],['pin','Map location',hasLocation],['report','Photo evidence',!!image]];
  return <IssueLayout active="report" kicker="Make a difference" title={<>Report an <em>issue.</em></>} subtitle="A safer, cleaner community begins with one accurate report." action={<Link className="ix-secondary" to="/issues">View community issues <BrandIcon name="arrow" size={17}/></Link>}>
    <div className="ix-report-grid"><form className="ix-report-form" onSubmit={handleSubmit} noValidate>
      {errorMessage&&<div className="ix-notice ix-error" role="alert">{errorMessage}</div>}{successMessage&&<div className="ix-notice ix-success" role="status">{successMessage} <Link to="/issues">View reports</Link></div>}
      <fieldset disabled={submitting} className="ix-fieldset"><section className="ix-panel ix-form-section"><div className="ix-step-head"><span>01</span><div><h2>Issue details</h2><p>Tell us what happened and how it affects the community.</p></div></div>
      <label htmlFor="report-title">Issue title <i>*</i></label><input id="report-title" name="title" value={formData.title} onChange={handleChange} placeholder="Example: Large pothole on main road" minLength={8} maxLength={100} required/><small className="ix-count">{formData.title.length}/100 · minimum 8</small>
      <label htmlFor="report-description">Description <i>*</i></label><textarea id="report-description" name="description" value={formData.description} onChange={handleChange} placeholder="Describe the problem, when it started and how it affects the community…" rows={5} minLength={30} maxLength={1500} required/><small className="ix-count">{formData.description.length}/1500 · minimum 30 characters and 5 words</small>
      <div className="ix-two"><div><label htmlFor="report-category">Category <i>*</i></label><select id="report-category" name="category_id" value={formData.category_id} onChange={handleChange} required><option value="">Select category</option>{CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div><label htmlFor="report-priority">Priority <i>*</i></label><select id="report-priority" name="priority" value={formData.priority} onChange={handleChange}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></div></div></section>
      <section className="ix-panel ix-form-section"><div className="ix-step-head"><span>02</span><div><h2>Pin the location</h2><p>Click the map or use your current location.</p></div><button className="ix-secondary" type="button" onClick={handleUseMyLocation}><BrandIcon name="pin" size={16}/> Use my location</button></div>
      <div className="ix-map ix-picker"><MapContainer center={[7.8731,80.7718]} zoom={8} scrollWheelZoom={false} style={{height:'100%',width:'100%'}}><TileLayer
  url="https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png"
  attribution="&copy; Stadia Maps &copy; OpenMapTiles &copy; OpenStreetMap contributors"
  referrerPolicy="strict-origin"
  crossOrigin="anonymous"
  maxZoom={20}
/><LocationPicker latitude={latitude} longitude={longitude} hasLocation={hasLocation} setLocation={setLocation}/><RecenterMap latitude={latitude} longitude={longitude} hasLocation={hasLocation}/></MapContainer></div><div className="ix-two"><div><label htmlFor="report-latitude">Latitude</label><input id="report-latitude" value={formData.latitude} placeholder="Select from map" readOnly/></div><div><label htmlFor="report-longitude">Longitude</label><input id="report-longitude" value={formData.longitude} placeholder="Select from map" readOnly/></div></div><small className="ix-location-state">{hasLocation?'Location selected ✓':'A map location is required.'}</small></section>
      <section className="ix-panel ix-form-section"><div className="ix-step-head"><span>03</span><div><h2>Photo evidence</h2><p>Upload a clear, genuine photo of the issue.</p></div></div><label className="ix-upload" htmlFor="report-photo"><BrandIcon name="report" size={36}/><strong>{image?'Choose a different photo':'Choose an issue photo'}</strong><span>JPG, PNG or WebP · maximum 5 MB · required</span><input id="report-photo" ref={fileInputRef} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={handleImageChange} required/></label>{imagePreview&&<div className="ix-upload-preview"><img src={imagePreview} alt="Selected issue preview"/><div><span>{image?.name}</span><button type="button" className="ix-secondary" onClick={()=>{setImage(null);if(fileInputRef.current)fileInputRef.current.value='';setSuccessMessage('');setErrorMessage('');}}>Remove photo</button></div></div>}</section></fieldset>
      <div className="ix-submit"><Link to="/dashboard" className="ix-secondary">Back to dashboard</Link><button type="submit" className="ix-primary" disabled={submitting}>{submitting?'Submitting…':'Submit report'} <BrandIcon name="arrow" size={19}/></button></div></form>
      <aside className="ix-report-aside"><section className="ix-panel ix-readiness"><span className="ix-kicker">YOUR REPORT</span><h2>Ready to submit?</h2><p>Complete all three sections to send your report.</p><div className="ix-progress" aria-label={`${readiness.filter(x=>x[2]).length} of 3 sections filled`}><i style={{width:`${readiness.filter(x=>x[2]).length/3*100}%`}}/></div>{readiness.map(([icon,label,ready])=><div className="ix-ready-row" key={label}><span><BrandIcon name={icon}/></span><b>{label}</b><small className={ready?'ready':''}>{ready?'Filled':'Required'}</small></div>)}<small>All fields are validated again on submission.</small></section><section className="ix-advice"><BrandIcon name="shield" size={31}/><h2>Report responsibly.</h2><p>Accurate information helps the right people respond.</p><ul><li>Describe the real issue clearly.</li><li>Choose the exact affected location.</li><li>Use a genuine photo, not an unrelated or fabricated image.</li><li>Avoid including private personal information.</li></ul><span>Reports may be reviewed by administrators.</span></section></aside></div>
  </IssueLayout>;
}
export default ReportIssue;
