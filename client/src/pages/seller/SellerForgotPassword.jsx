import React, { useState } from "react";
import { FaEnvelope, FaKey, FaEye, FaEyeSlash, FaChevronRight, FaArrowLeft, FaCheckCircle, FaShieldAlt } from "react-icons/fa";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import AuthLayout, { Field, SubmitButton, ErrorAlert } from "../../components/AuthLayout";
import { ButtonCartLoader } from "../../components/EcommerceLoader";

const HERO_1 = {
  heading: "Locked out of",
  subheading: "your",
  highlight: "store?",
  text: "Reset your password and get back to your dashboard.",
  points: [
    "Enter your registered seller email",
    "Verify the 6-digit OTP",
    "Set a new password",
  ],
};

const HERO_2 = {
  heading: "Check your",
  subheading: "email for the",
  highlight: "code.",
  text: "We sent a 6-digit OTP to your registered email.",
  points: [
    "Look in your inbox",
    "Check the spam folder too",
    "Enter the code to continue",
  ],
};

const HERO_3 = {
  heading: "Almost",
  subheading: "back in",
  highlight: "business.",
  text: "Choose a new password for your seller account.",
  points: [
    "Use at least 6 characters",
    "Type it twice to confirm",
    "Log in with the new password",
  ],
};

const VIEWS = {
  1: { hero: HERO_1, title: "Forgot password?", subtitle: "Step 1 of 3: request a recovery OTP." },
  2: { hero: HERO_2, title: "Verify OTP", subtitle: "Step 2 of 3: enter the 6-digit code." },
  3: { hero: HERO_3, title: "New password", subtitle: "Step 3 of 3: reset your password." },
};

const SellerForgotPassword = () => {
  const navigate = useNavigate();

  // 1: Email, 2: OTP Verification, 3: New Password Reset
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Form States
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Show/Hide Password States
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // STEP 1: Send OTP to Email
  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        `${import.meta.env.VITE_APP_BASE_URL}/api/seller/forgot-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to send OTP.");

      toast.success("6-digit OTP sent to your email!");
      setStep(2);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // STEP 2: Verify OTP First
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.trim().length !== 6) {
      setErrorMessage("Please enter a valid OTP.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        `${import.meta.env.VITE_APP_BASE_URL}/api/seller/verify-otp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, otp }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Invalid OTP.");

      toast.success("OTP Verified! Set your new password.");
      setStep(3);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // STEP 3: Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        `${import.meta.env.VITE_APP_BASE_URL}/api/seller/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, otp, newPassword }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to reset password.");

      toast.success("Password reset successful! Please login.");
      navigate("/seller/login");
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout {...VIEWS[step]} loading={isSubmitting} loadingText="Please wait...">
      <div className="flex gap-2">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-accent" : "bg-primary/10"}`} />
        ))}
      </div>

      <ErrorAlert message={errorMessage} />

      {step === 1 && (
        <form onSubmit={handleRequestOtp} className="space-y-4">
          <Field id="email" label="Registered seller email" Icon={FaEnvelope} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="merchant@avgmart.com" />
          <SubmitButton disabled={isSubmitting}>
            {isSubmitting ? <ButtonCartLoader text="Sending..." /> : <><span>Send OTP</span><FaChevronRight className="text-xs" /></>}
          </SubmitButton>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <Field id="otp" label="6-digit OTP" Icon={FaShieldAlt} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456" className="text-center text-lg tracking-[0.4em]" />
          <SubmitButton disabled={isSubmitting}>
            {isSubmitting ? <ButtonCartLoader text="Verifying..." /> : <><span>Verify OTP</span><FaCheckCircle /></>}
          </SubmitButton>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <Field id="newPassword" label="New password" Icon={FaKey} type={showNewPassword ? "text" : "password"} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters"
            right={
              <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} aria-label={showNewPassword ? "Hide password" : "Show password"} className="cursor-pointer text-gray-400 hover:text-primary">
                {showNewPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            }
          />
          <Field id="confirmPassword" label="Confirm new password" Icon={FaKey} type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Type it again"
            right={
              <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? "Hide password" : "Show password"} className="cursor-pointer text-gray-400 hover:text-primary">
                {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            }
          />
          <SubmitButton disabled={isSubmitting}>
            {isSubmitting ? <ButtonCartLoader text="Saving..." /> : "Update password"}
          </SubmitButton>
        </form>
      )}

      <Link to="/seller/login" className="flex items-center justify-center gap-2 text-sm font-bold text-primary hover:underline">
        <FaArrowLeft className="text-xs" /> Back to login
      </Link>
    </AuthLayout>
  );
};

export default SellerForgotPassword;
