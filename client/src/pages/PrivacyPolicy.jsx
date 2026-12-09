import React from 'react';
import LegalLayout from '../components/LegalLayout';

const SECTIONS = [
    {
        title: 'Third-Party Data Sharing',
        points: [
            <>We <strong className="text-primary">do not sell, rent, or trade</strong> your personal information to third-party marketing companies. Data is shared exclusively with verified operational logistics carriers (for shipment tracking) and authorized payment gateways (for transaction clearance).</>,
        ],
    },
    {
        title: 'Cookies & Session Storage',
        points: [
            <>AVG MART utilizes session cookies to keep track of items added to your active shopping cart, account authorization tokens, and general site performance analytics. You can adjust your browser to block cookies, though cart persistence may be affected.</>,
        ],
    },
    {
        title: 'Data Safeguards & Encryption',
        points: [
            <>We employ SSL/TLS end-to-end encryption protocols across the entire AVG MART web network to keep your personal transactions protected at all times.</>,
        ],
    },
];

const CARDS = [
    ['Information Collected', 'Contact details (Name, Email, Phone), delivery shipping addresses, device IP details, and order history required to process your grocery & product deliveries.'],
    ['100% Secure Usage', 'Your data is exclusively utilized to process orders, facilitate doorstep delivery, optimize search preferences, and prevent fraudulent attempts.'],
];

const PrivacyPolicy = () => (
    <LegalLayout
        crumb="Privacy Policy"
        title="Privacy"
        highlight="Policy"
        subtitle="Effective Date: July 31, 2026"
        intro={<>At <strong className="text-primary">AVG MART</strong>, we take customer data privacy seriously. This document outlines the types of personal data we collect, how it is secured using top-tier encryption, and how you can exercise your data rights.</>}
        sections={SECTIONS}
        help={{ title: "Want to remove your account data?", text: "Request complete data erasure by emailing our Data Officer.", email: "privacy@avgmart.com", button: "Privacy Desk" }}
    >
        <div className="grid gap-4 sm:grid-cols-2">
            {CARDS.map(([heading, text]) => (
                <div key={heading} className="rounded-3xl bg-white p-6 shadow-sm">
                    <h3 className="text-sm font-extrabold text-primary">{heading}</h3>
                    <span className="mt-2 block h-1 w-10 rounded-full bg-accent" />
                    <p className="mt-3 text-sm leading-relaxed text-gray-600">{text}</p>
                </div>
            ))}
        </div>
    </LegalLayout>
);

export default PrivacyPolicy;
