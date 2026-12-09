import React, { useState } from "react";
import {
  FaEnvelope,
  FaKey,
  FaUser,
  FaEye,
  FaEyeSlash,
  FaChevronRight,
  FaShieldAlt,
} from "react-icons/fa";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { useGoogleLogin } from "@react-oauth/google";
import { ButtonCartLoader } from "../components/EcommerceLoader";
import AuthLayout, { Field, SubmitButton, ErrorAlert, GoogleButton } from "../components/AuthLayout";

const HERO = {
  heading: "Join AVG MART,",
  subheading: "start shopping",
  highlight: "today.",
  text: "Create your account and get everyday essentials delivered.",
  points: [
    "Groceries, electronics and more in one place",
    "Fast express delivery to your doorstep",
    "Easy replacement and returns",
  ],
};
const OTP_HERO = {
  heading: "One last step,",
  subheading: "verify your",
  highlight: "email.",
  text: "The code confirms that this email address belongs to you.",
  points: [
    "Check your inbox and spam folder",
    "Enter all 6 digits",
    "Wrong address? You can change it",
  ],
};

const Signup = () => {
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: Registration Form, 2: OTP Entry
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingText, setLoadingText] = useState("Processing...");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [formData, setFormData] = useState({ name: "", email: "", password: "" });
  const [otp, setOtp] = useState("");

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleGoogleSuccess = async (tokenResponse) => {
    setIsSubmitting(true);
    setLoadingText("Verifying Google Account...");
    setErrorMessage("");
    try {
      const response = await fetch(
        `${import.meta.env.VITE_APP_BASE_URL}/api/auth/google`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ access_token: tokenResponse.access_token }),
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Google registration failed.");

      localStorage.setItem("token", data.token);
      localStorage.setItem("userRole", data.user.role);
      localStorage.setItem("userName", data.user.name);

      toast.success(`Account ready! Welcome, ${data.user.name || "User"}!`);

      if (data.user.role === "admin") navigate("/admin/dashboard");
      else if (data.user.role === "branch_admin") navigate("/branch-admin/dashboard");
      else navigate("/profile");
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };


  const signupWithGoogle = useGoogleLogin({
    onSuccess: handleGoogleSuccess,
    onError: () => setErrorMessage("Google signup failed. Please try again."),
  });

  // STEP 1: REGISTER ACCOUNT AND DISPATCH OTP
  const handleSubmitSignup = async (e) => {
    e.preventDefault();
    if (!termsAccepted) return;

    setIsSubmitting(true);
    setLoadingText("Sending Verification OTP...");
    setErrorMessage("");

    try {
      const response = await fetch(
        `${import.meta.env.VITE_APP_BASE_URL}/api/auth/signup`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Something went wrong during signup.");

      toast.success("Verification code sent to your email!");
      setStep(2);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // STEP 2: VERIFY SIGNUP OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setLoadingText("Verifying OTP...");
    setErrorMessage("");

    try {
      const response = await fetch(
        `${import.meta.env.VITE_APP_BASE_URL}/api/auth/signup/verify-otp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: formData.email, otp }),
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Invalid OTP verification code.");

      localStorage.setItem("token", data.token);
      localStorage.setItem("userRole", data.user.role);
      localStorage.setItem("userName", data.user.name);

      toast.success("Email verified successfully! Profile activated.");
      navigate("/profile");
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      hero={step === 1 ? HERO : OTP_HERO}
      title={step === 1 ? "Create account" : "Verify your email"}
      subtitle={step === 1 ? "Sign up to start shopping." : `Enter the 6-digit code sent to ${formData.email}.`}
      loading={isSubmitting}
      loadingText={loadingText}
    >
      <ErrorAlert message={errorMessage} />

      {step === 1 ? (
        <>
          <GoogleButton onClick={() => signupWithGoogle()} disabled={isSubmitting} />

          <div className="flex items-center gap-3 text-xs text-gray-400">
            <span className="h-px flex-1 bg-gray-200" /> or use email <span className="h-px flex-1 bg-gray-200" />
          </div>

          <form onSubmit={handleSubmitSignup} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
            <Field id="name" label="Full name" Icon={FaUser} type="text" name="name" value={formData.name} onChange={handleInputChange} placeholder="Your name" />
            <Field id="email" label="Email address" Icon={FaEnvelope} type="email" name="email" value={formData.email} onChange={handleInputChange} placeholder="name@example.com" />
            </div>
            <Field id="password" label="Password" Icon={FaKey} type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleInputChange} placeholder="Minimum 8 characters"
              right={
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="cursor-pointer text-gray-400 hover:text-primary">
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          }
            />
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-gray-500">
              <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 cursor-pointer accent-primary" />
              <span>I accept the <Link to="/terms-and-conditions" target="_blank" className="font-semibold text-primary underline">terms and conditions</Link>.</span>
            </label>
            <SubmitButton disabled={isSubmitting || !termsAccepted}>
          {isSubmitting ? <ButtonCartLoader text="Creating Profile..." /> : <><span>Get OTP code</span><FaChevronRight className="text-xs" /></>}
        </SubmitButton>
          </form>
        </>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <Field id="otp" label="6-digit OTP" Icon={FaShieldAlt} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="123456" className="text-center !text-xl !font-bold tracking-[0.4em]" />
          <SubmitButton disabled={isSubmitting || otp.length !== 6}>
          {isSubmitting ? <ButtonCartLoader text="Activating Profile..." /> : <><span>Verify and activate</span><FaChevronRight className="text-xs" /></>}
        </SubmitButton>
          <button type="button" onClick={() => setStep(1)} className="w-full cursor-pointer text-xs font-semibold text-gray-500 hover:text-primary">Change email address</button>
        </form>
      )}

      <p className="text-center text-sm text-gray-500">
        Already have an account? <Link to="/login" className="font-bold text-primary hover:underline">Log in</Link>
      </p>
    </AuthLayout>
  );
};

export default Signup;
