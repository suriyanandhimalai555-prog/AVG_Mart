import React, { useState } from "react";
import {
  FaEnvelope,
  FaKey,
  FaEye,
  FaEyeSlash,
  FaChevronRight,
} from "react-icons/fa";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { useGoogleLogin } from "@react-oauth/google";
import { ButtonCartLoader } from "../components/EcommerceLoader";
import AuthLayout, { Field, SubmitButton, ErrorAlert, GoogleButton } from "../components/AuthLayout";

const HERO = {
  heading: "Your cart is",
  subheading: "waiting for",
  highlight: "you.",
  text: "Log in and pick up right where you left off.",
  points: [
    "Track your orders",
    "Check out faster with your saved cart",
    "Manage your profile and details",
  ],
};

const Login = () => {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingText, setLoadingText] = useState("Logging in...");
  const [errorMessage, setErrorMessage] = useState("");
  const [formData, setFormData] = useState({ email: "", password: "" });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleGoogleSuccess = async (tokenResponse) => {
    setIsSubmitting(true);
    setLoadingText("Verifying Google Credentials...");
    setErrorMessage("");
    try {
      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token: tokenResponse.access_token }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Google auth failed.");

      localStorage.setItem("token", data.token);
      localStorage.setItem("userRole", data.user.role);
      localStorage.setItem("userName", data.user.name);

      toast.success(`Welcome, ${data.user.name || "User"}!`);

      if (data.user.role === "admin") navigate("/admin/dashboard");
      else if (data.user.role === "branch_admin") navigate("/branch-admin/dashboard");
      else navigate("/profile");
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const loginWithGoogle = useGoogleLogin({
    onSuccess: handleGoogleSuccess,
    onError: () => setErrorMessage("Google Sign-In was unsuccessful. Try again."),
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setLoadingText("Authenticating User...");
    setErrorMessage("");

    try {
      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email, password: formData.password }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Invalid email or password.");

      localStorage.setItem("token", data.token);
      localStorage.setItem("userRole", data.user.role);
      localStorage.setItem("userName", data.user.name);

      toast.success(`Welcome back, ${data.user.name || "User"}!`);

      if (data.user.role === "admin") navigate("/admin/dashboard");
      else if (data.user.role === "branch_admin") navigate("/branch-admin/dashboard");
      else navigate("/profile");
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout hero={HERO} title="Welcome back" subtitle="Log in to continue shopping." loading={isSubmitting} loadingText={loadingText}>
      <GoogleButton onClick={() => loginWithGoogle()} disabled={isSubmitting} />

      <div className="flex items-center gap-3 text-xs text-gray-400">
        <span className="h-px flex-1 bg-gray-200" /> or use email <span className="h-px flex-1 bg-gray-200" />
      </div>

      <ErrorAlert message={errorMessage} />

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field id="email" label="Email address" Icon={FaEnvelope} type="email" name="email" value={formData.email} onChange={handleInputChange} placeholder="name@example.com" />
        <Field id="password" label="Password" Icon={FaKey} type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleInputChange} placeholder="Your password"
          extra={<Link to="/forgot-password" className="text-xs font-semibold text-primary hover:underline">Forgot password?</Link>}
          right={
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="cursor-pointer text-gray-400 hover:text-primary">
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          }
        />
        <SubmitButton disabled={isSubmitting}>
          {isSubmitting ? <ButtonCartLoader text="Signing In..." /> : <><span>Log in</span><FaChevronRight className="text-xs" /></>}
        </SubmitButton>
      </form>

      <p className="text-center text-sm text-gray-500">
        New to AVG MART? <Link to="/signup" className="font-bold text-primary hover:underline">Create an account</Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
