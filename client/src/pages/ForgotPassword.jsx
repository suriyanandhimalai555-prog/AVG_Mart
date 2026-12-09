import React, { useState } from "react";
import { FaEnvelope, FaKey, FaShieldAlt, FaEye, FaEyeSlash, FaChevronRight, FaArrowLeft } from "react-icons/fa";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { ButtonCartLoader } from "../components/EcommerceLoader";
import AuthLayout, { Field, SubmitButton, ErrorAlert } from "../components/AuthLayout";

const HERO = {
  heading: "Locked out?",
  subheading: "Get back in",
  highlight: "safely.",
  text: "Reset your password in two quick steps.",
  points: [
    "Enter your registered email",
    "Get a 6-digit code by email",
    "Set a new password and log in",
  ],
};

const ForgotPassword = () => {
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: Request OTP, 2: Enter OTP & New Password
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingText, setLoadingText] = useState("Processing...");
  const [errorMessage, setErrorMessage] = useState("");

  // STEP 1: REQUEST FORGOT PASSWORD OTP
  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setLoadingText("Sending Reset Code...");
    setErrorMessage("");

    try {
      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/forgot-password/request-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to send reset code.");

      toast.success("Reset code sent to your email!");
      setStep(2);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // STEP 2: RESET PASSWORD WITH OTP
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setLoadingText("Resetting Password...");
    setErrorMessage("");

    try {
      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/forgot-password/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, newPassword }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to reset password.");

      toast.success("Password reset successfully! Please log in.");
      navigate("/login");
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      hero={HERO}
      title={step === 1 ? "Forgot password?" : "Set a new password"}
      subtitle={step === 1 ? "We will email you a 6-digit code." : `Code sent to ${email}.`}
      loading={isSubmitting}
      loadingText={loadingText}
    >
      <ErrorAlert message={errorMessage} />

      {step === 1 ? (
        <form onSubmit={handleRequestOtp} className="space-y-4">
          <Field id="email" label="Email address" Icon={FaEnvelope} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
          <SubmitButton disabled={isSubmitting}>
          {isSubmitting ? <ButtonCartLoader text="Requesting Code..." /> : <><span>Send reset code</span><FaChevronRight className="text-xs" /></>}
        </SubmitButton>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <Field id="otp" label="6-digit OTP" Icon={FaShieldAlt} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="123456" className="text-center !text-xl !font-bold tracking-[0.4em]" />
          <Field id="newPassword" label="New password" Icon={FaKey} type={showPassword ? "text" : "password"} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minimum 8 characters"
              right={
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="cursor-pointer text-gray-400 hover:text-primary">
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          }
          />
          <SubmitButton disabled={isSubmitting || otp.length !== 6 || !newPassword}>
          {isSubmitting ? <ButtonCartLoader text="Updating Password..." /> : <><span>Update password</span><FaChevronRight className="text-xs" /></>}
        </SubmitButton>
        </form>
      )}

      <Link to="/login" className="flex items-center justify-center gap-2 text-sm font-semibold text-gray-500 hover:text-primary">
        <FaArrowLeft className="text-xs" /> Back to login
      </Link>
    </AuthLayout>
  );
};

export default ForgotPassword;
