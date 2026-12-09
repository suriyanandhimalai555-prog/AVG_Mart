import React, { useState } from "react";
import { FaEnvelope, FaKey, FaEye, FaEyeSlash, FaChevronRight } from "react-icons/fa";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import AuthLayout, { Field, SubmitButton, ErrorAlert } from "../../components/AuthLayout";
import { ButtonCartLoader } from "../../components/EcommerceLoader";

const HERO = {
  heading: "Your store is",
  subheading: "open for",
  highlight: "business.",
  text: "Log in to your seller dashboard and keep your shop running.",
  points: [
    "Manage your product listings",
    "Keep track of your orders",
    "Update your store details",
  ],
};

const SellerLogin = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [formData, setFormData] = useState({ email: "", password: "" });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        `${import.meta.env.VITE_APP_BASE_URL}/api/seller/login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Invalid seller credentials.");

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.setItem("userRole", "seller");
      localStorage.setItem("userName", data.user.name || data.user.store_name);

      toast.success(`Welcome back, ${data.user.name || data.user.store_name}!`);
      navigate("/seller/dashboard");
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout hero={HERO} title="Seller login" subtitle="Log in to your seller dashboard." loading={isSubmitting} loadingText="Signing you in...">
      <ErrorAlert message={errorMessage} />

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field id="email" label="Seller email" Icon={FaEnvelope} type="email" name="email" value={formData.email} onChange={handleInputChange} placeholder="merchant@avgmart.com" />
        <Field id="password" label="Password" Icon={FaKey} type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleInputChange} placeholder="Your password"
          extra={<Link to="/seller/forgot-password" className="text-xs font-semibold text-primary hover:underline">Forgot password?</Link>}
          right={
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="cursor-pointer text-gray-400 hover:text-primary">
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
          }
        />
        <SubmitButton disabled={isSubmitting}>
          {isSubmitting ? <ButtonCartLoader text="Signing In..." /> : <><span>Login to dashboard</span><FaChevronRight className="text-xs" /></>}
        </SubmitButton>
      </form>

      <p className="text-center text-sm text-gray-500">
        Want to start selling? <Link to="/seller/signup" className="font-bold text-primary hover:underline">Register as a seller</Link>
      </p>
    </AuthLayout>
  );
};

export default SellerLogin;
