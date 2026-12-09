import React, { useState, useEffect } from "react";
import {
  FaUser, FaEnvelope, FaPhone, FaKey, FaEye, FaEyeSlash, FaBuilding, FaStore, FaMapMarkerAlt,
  FaTruck, FaUniversity, FaCreditCard, FaCheck, FaChevronRight, FaChevronLeft, FaTag,
  FaFileUpload, FaCity, FaMap, FaMapPin, FaCode,
} from "react-icons/fa";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import AuthLayout, { Field, SubmitButton, ErrorAlert } from "../../components/AuthLayout";
import { ButtonCartLoader } from "../../components/EcommerceLoader";

const STEPS = [
  { id: 1, label: "Account creation" },
  { id: 2, label: "Verify tax details" },
  { id: 3, label: "Store name" },
  { id: 4, label: "Pickup address" },
  { id: 5, label: "Bank details" },
];

const HERO = {
  heading: "Sell your",
  subheading: "products on",
  highlight: "AVG MART.",
  text: "Set up your seller account in five short steps.",
  points: [
    "Keep your PAN ready (GSTIN is optional)",
    "Add your pickup address",
    "Add your bank details for your account",
  ],
};

const CONTROL = "w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 text-sm font-medium text-gray-900 outline-none transition focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10";

const SellerRegister = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [currentStep, setCurrentStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Complete Form State covering all 5 steps
  const [formData, setFormData] = useState({
    // Step 1: Account details
    owner_name: "",
    email: "",
    password: "",
    phone: "",
    referral_code: "",

    // Step 2: Tax Details
    gst_number: "",
    gst_document: null,
    pan_number: "",

    // Step 3: Store details
    store_name: "",
    store_description: "",

    // Step 4: Shipping & Pickup
    pickup_address: "",
    city: "",
    state: "",
    pincode: "",
    shipping_type: "standard",

    // Step 5: Bank details
    account_holder: "",
    account_number: "",
    ifsc_code: "",
    bank_name: "",
  });

  // Track the initial URL referral code so we know if it was pre-filled via link
  const initialUrlRefCode = searchParams.get("referral_code")?.toUpperCase() || "";

  // Set referral code initial value ONLY ONCE when page mounts
  useEffect(() => {
    const refCodeFromUrl = searchParams.get("referral_code");
    if (refCodeFromUrl) {
      setFormData((prev) => ({
        ...prev,
        referral_code: refCodeFromUrl.toUpperCase(),
      }));
    }
  }, [searchParams]);

  const handleChange = (e) => {
    let { name, value } = e.target;

    // Auto uppercase and restrict to alphanumeric for GST and PAN
    if (name === "gst_number" || name === "pan_number") {
      value = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    }
    if (name === "pincode") {
      value = value.replace(/\D/g, "").slice(0, 6);
    }

    setFormData({ ...formData, [name]: value });
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFormData({ ...formData, [e.target.name]: e.target.files[0] });
    }
  };

  const validateCurrentStep = () => {
    setErrorMessage("");
    if (currentStep === 1) {
      if (!formData.owner_name || !formData.email || !formData.password || !formData.phone) {
        setErrorMessage("Please fill in all required account creation fields.");
        return false;
      }
      if (formData.phone.replace(/\D/g, "").slice(-10).length !== 10) {
        setErrorMessage("Enter a valid 10-digit phone number.");
        return false;
      }
    } else if (currentStep === 2) {
      if (!formData.pan_number || formData.pan_number.trim() === "") {
        setErrorMessage("Please enter your PAN number.");
        return false;
      }
      if (formData.pan_number.length !== 10) {
        setErrorMessage("PAN number must be exactly 10 characters.");
        return false;
      }
      if (formData.gst_number && formData.gst_number.trim() !== "" && formData.gst_number.length !== 15) {
        setErrorMessage("GSTIN number must be exactly 15 characters if provided.");
        return false;
      }
    } else if (currentStep === 3) {
      if (!formData.store_name) {
        setErrorMessage("Please enter your store name.");
        return false;
      }
    } else if (currentStep === 4) {
      if (!formData.pickup_address || !formData.city || !formData.state || !formData.pincode) {
        setErrorMessage("Please complete your pickup address details.");
        return false;
      }
      if (!/^\d{6}$/.test(formData.pincode)) {
        setErrorMessage("Pickup pincode must be exactly 6 digits.");
        return false;
      }
    } else if (currentStep === 5) {
      if (!formData.account_number || !formData.ifsc_code || !formData.account_holder) {
        setErrorMessage("Please fill in required bank details.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateCurrentStep()) {
      setCurrentStep((prev) => Math.min(prev + 1, STEPS.length));
    }
  };

  const handleBack = () => {
    setErrorMessage("");
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (currentStep < STEPS.length) return handleNext();
    if (!validateCurrentStep()) return;

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const dataPayload = new FormData();
      Object.keys(formData).forEach((key) => {
        if (formData[key] !== null && formData[key] !== undefined) {
          dataPayload.append(key, formData[key]);
        }
      });

      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/seller/register`, {
        method: "POST",
        body: dataPayload,
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Registration failed.");

      localStorage.setItem("token", data.token);
      localStorage.setItem("userRole", "seller");
      localStorage.setItem("userName", data.user?.store_name || formData.store_name);

      toast.success("Merchant Account Created & Saved Successfully!");
      navigate("/seller/dashboard");
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <AuthLayout hero={HERO} title="Become a seller" subtitle={`Step ${currentStep} of ${STEPS.length}: ${STEPS[currentStep - 1].label}`} loading={isSubmitting} loadingText="Creating your store...">
      <ol className="flex items-center">
        {STEPS.map((step) => (
          <li key={step.id} className={`flex items-center ${step.id > 1 ? "flex-1" : ""}`}>
            {step.id > 1 && <span className={`mx-1.5 h-0.5 flex-1 rounded-full ${step.id <= currentStep ? "bg-accent" : "bg-primary/10"}`} />}
            <span title={step.label} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${
              step.id < currentStep ? "bg-accent text-primary" : step.id === currentStep ? "bg-primary text-white ring-4 ring-primary/10" : "bg-primary-soft text-gray-400"
            }`}>
              {step.id < currentStep ? <FaCheck /> : step.id}
            </span>
          </li>
        ))}
      </ol>

      <ErrorAlert message={errorMessage} />

      <form onSubmit={handleSubmit} className="space-y-5">
          {currentStep === 1 && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field id="owner_name" label="Owner name" Icon={FaUser} type="text" name="owner_name" value={formData.owner_name} onChange={handleChange} placeholder="Muthu" />
              <Field id="phone" label="Phone number" Icon={FaPhone} type="tel" name="phone" value={formData.phone} onChange={handleChange} placeholder="+91 98765 43210" />
              <div className="sm:col-span-2">
              <Field id="email" label="Email address" Icon={FaEnvelope} type="email" name="email" value={formData.email} onChange={handleChange} placeholder="seller@domain.com" />
            </div>
              <div className="sm:col-span-2">
                <Field id="password" label="Password" Icon={FaKey} type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange} placeholder="Create a password" right={
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="cursor-pointer text-gray-400 hover:text-primary">
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
              } />
              </div>
              <div className="sm:col-span-2">
                <Field id="referral_code" label="Referral code (optional)" Icon={FaTag} type="text" name="referral_code" value={formData.referral_code} onChange={handleChange} placeholder="e.g. MKT-8832" required={false} className="uppercase"
                  extra={initialUrlRefCode && formData.referral_code === initialUrlRefCode && <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Applied via link</span>}
                />
              </div>
            </div>
          )}
          {currentStep === 2 && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
              <Field id="pan_number" label="PAN number (10 characters)" Icon={FaCreditCard} type="text" name="pan_number" value={formData.pan_number} onChange={handleChange} placeholder="ABCDE1234F" maxLength={10} className="uppercase tracking-widest" />
            </div>
              <div className="sm:col-span-2">
              <Field id="gst_number" label="GSTIN (optional, 15 characters)" Icon={FaBuilding} type="text" name="gst_number" value={formData.gst_number} onChange={handleChange} placeholder="22AAAAA0000A1Z5" required={false} maxLength={15} className="uppercase tracking-widest" />
            </div>
              <label className="flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-primary/20 bg-primary-soft p-4 hover:border-accent sm:col-span-2">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-accent"><FaFileUpload /></span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-primary">{formData.gst_document ? formData.gst_document.name : "Upload GST certificate"}</span>
                  <span className="block text-xs text-gray-500">Optional, PDF or image</span>
                </span>
                <input type="file" name="gst_document" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileChange} className="sr-only" />
              </label>
            </div>
          )}
          {currentStep === 3 && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
              <Field id="store_name" label="Store name" Icon={FaStore} type="text" name="store_name" value={formData.store_name} onChange={handleChange} placeholder="Apex Digital Store" />
            </div>
              <div className="sm:col-span-2">
                <label htmlFor="store_description" className="mb-1 block text-xs font-semibold text-gray-700">Store description (optional)</label>
                <textarea id="store_description" name="store_description" rows="4" value={formData.store_description} onChange={handleChange} placeholder="Tell buyers what your store sells" className={`${CONTROL} resize-none px-4`} />
              </div>
            </div>
          )}
          {currentStep === 4 && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
              <Field id="pickup_address" label="Pickup address" Icon={FaMapMarkerAlt} type="text" name="pickup_address" value={formData.pickup_address} onChange={handleChange} placeholder="Building no, street, area" />
            </div>
              <Field id="city" label="City" Icon={FaCity} type="text" name="city" value={formData.city} onChange={handleChange} placeholder="Bengaluru" />
              <Field id="state" label="State" Icon={FaMap} type="text" name="state" value={formData.state} onChange={handleChange} placeholder="Karnataka" />
              <Field id="pincode" label="Pincode" Icon={FaMapPin} type="text" name="pincode" value={formData.pincode} onChange={handleChange} placeholder="560001" inputMode="numeric" />
              <div>
                <label htmlFor="shipping_type" className="mb-1 block text-xs font-semibold text-gray-700">Shipping mode</label>
                <div className="relative flex items-center">
                  <FaTruck className="absolute left-4 text-sm text-gray-400" />
                  <select id="shipping_type" name="shipping_type" value={formData.shipping_type} onChange={handleChange} className={`${CONTROL} pl-11 pr-3`}>
                    <option value="standard">AVG Logistics Fulfilled</option>
                    <option value="self">Self Ship / Local Express</option>
                  </select>
                </div>
              </div>
            </div>
          )}
          {currentStep === 5 && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
              <Field id="account_holder" label="Account holder name" Icon={FaUser} type="text" name="account_holder" value={formData.account_holder} onChange={handleChange} placeholder="Name as per bank" />
            </div>
              <Field id="bank_name" label="Bank name" Icon={FaUniversity} type="text" name="bank_name" value={formData.bank_name} onChange={handleChange} placeholder="State Bank of India" />
              <Field id="ifsc_code" label="IFSC code" Icon={FaCode} type="text" name="ifsc_code" value={formData.ifsc_code} onChange={handleChange} placeholder="SBIN0001234" className="uppercase" />
              <div className="sm:col-span-2">
              <Field id="account_number" label="Bank account number" Icon={FaCreditCard} type="password" name="account_number" value={formData.account_number} onChange={handleChange} placeholder="Account number" />
            </div>
            </div>
          )}

        <div className="flex gap-3">
          {currentStep > 1 && (
            <button type="button" onClick={handleBack} className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-5 text-sm font-bold text-primary hover:bg-primary-soft">
              <FaChevronLeft className="text-xs" /> Back
            </button>
          )}
          <div className="flex-1">
            <SubmitButton disabled={isSubmitting}>
              {isSubmitting ? <ButtonCartLoader text="Submitting..." /> : currentStep < STEPS.length ? <><span>Continue</span><FaChevronRight className="text-xs" /></> : <><span>Submit application</span><FaCheck /></>}
            </SubmitButton>
          </div>
        </div>
      </form>

      <p className="text-center text-sm text-gray-500">
        Already registered? <Link to="/seller/login" className="font-bold text-primary hover:underline">Seller login</Link>
      </p>
    </AuthLayout>
  );
};

export default SellerRegister;
