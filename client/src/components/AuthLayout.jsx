import React from "react";
import { Link } from "react-router-dom";
import { FaArrowLeft, FaCheck } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import Logo from "../assets/logo.png";
import { EcommerceLoader } from "./EcommerceLoader";

export const Field = ({ label, Icon, extra, right, className = "", ...props }) => (
  <div>
    <div className="mb-1 flex items-center justify-between">
      <label htmlFor={props.id} className="text-xs font-semibold text-gray-700">{label}</label>
      {extra}
    </div>
    <div className="group relative flex items-center">
      <Icon className="absolute left-4 text-sm text-gray-400 transition group-focus-within:text-primary" />
      <input
        required
        {...props}
        className={`w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-11 pr-11 text-sm font-medium text-gray-900 outline-none transition placeholder:text-gray-400 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/10 ${className}`}
      />
      {right && <div className="absolute right-4 flex">{right}</div>}
    </div>
  </div>
);

export const SubmitButton = ({ children, ...props }) => (
  <button
    type="submit"
    {...props}
    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-sm font-bold text-primary transition hover:brightness-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
  >
    {children}
  </button>
);

export const GoogleButton = (props) => (
  <button type="button" {...props} className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-primary/30 hover:bg-gray-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50">
    <FcGoogle className="text-xl" /> Continue with Google
  </button>
);

export const ErrorAlert = ({ message }) =>
  message ? (
    <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-center text-xs font-semibold text-rose-600">{message}</div>
  ) : null;

const AuthLayout = ({ hero, title, subtitle, loading, loadingText, children }) => {
  const words = title.split(" ");
  const last = words.pop();

  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-hidden bg-primary">
      <div className="pointer-events-none absolute -right-40 -top-40 -z-10 h-[520px] w-[520px] rounded-full bg-accent/20 blur-[120px]" />
      <p aria-hidden="true" className="pointer-events-none absolute -bottom-[3vw] left-0 -z-10 w-full select-none whitespace-nowrap text-center text-[17vw] font-black leading-none tracking-tighter text-white/[0.06]">
        AVG MART
      </p>

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3">
        <Link to="/" className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1.5"><img src={Logo} alt="" className="h-full w-full object-contain" /></span>
          <span className="text-xl font-black tracking-tight text-white">AVG <span className="text-accent">MART</span></span>
        </Link>
        <Link to="/" className="flex items-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10">
          <FaArrowLeft className="text-xs" /> <span className="hidden sm:inline">Back to home</span><span className="sm:hidden">Home</span>
        </Link>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 pb-6 pt-1 lg:grid-cols-[1fr_500px]">
        <section className="hidden text-white lg:block">
          <h2 className="text-5xl font-extrabold leading-[1.1] tracking-tight xl:text-6xl">
            {hero.heading}<br />{hero.subheading} <span className="text-accent">{hero.highlight}</span>
          </h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-white/75">{hero.text}</p>
          <ul className="mt-9 space-y-4">
            {hero.points.map((perk) => (
              <li key={perk} className="flex items-center gap-3 text-sm font-semibold">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-[10px] text-primary"><FaCheck /></span>
                {perk}
              </li>
            ))}
          </ul>
        </section>

        <div className="relative mx-auto w-full max-w-[500px] overflow-hidden rounded-[28px] bg-white p-6 shadow-2xl shadow-black/30 sm:px-8 sm:py-6">
          {loading && <EcommerceLoader message={loadingText} />}
          <h1 className="text-3xl font-extrabold tracking-tight text-primary ">
            {words.join(" ")} <span className="text-accent">{last}{/[?.!]$/.test(last) ? "" : "."}</span>
          </h1>
          <p className="mb-4 mt-1 text-sm text-gray-500">{subtitle}</p>
          <div className="space-y-3.5">{children}</div>
        </div>
      </main>
    </div>
  );
};

export default AuthLayout;
