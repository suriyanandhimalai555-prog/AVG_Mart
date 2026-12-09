import React from 'react';
import { Zap, Building2, MapPin } from 'lucide-react';
import LegalLayout from '../components/LegalLayout';

const TIMELINES = [
    { icon: Zap, time: '10 - 20', unit: 'mins', title: 'Instant Express', text: 'Priority dispatch for nearby dark stores.' },
    { icon: Building2, time: '3 - 5', unit: 'days', title: 'Metro & Major Cities', text: 'Direct courier air and surface transit.' },
    { icon: MapPin, time: '5 - 7', unit: 'days', title: 'Rest of India', text: 'Delivered straight to doorstep pincodes.' },
];

const SECTIONS = [
    {
        title: 'Shipping Costs & Charges',
        points: [
            <><strong className="text-primary">FREE Shipping:</strong> Applicable on orders exceeding ₹499 across all eligible pincodes.</>,
            <><strong className="text-primary">Standard Fee:</strong> A nominal ₹49 delivery charge is applied to orders under ₹499.</>,
            <>Any applicable COD processing charges will be calculated and highlighted directly at the checkout step.</>,
        ],
    },
    {
        title: 'Order Tracking & Dispatch Notifications',
        points: [
            <>As soon as your shipment leaves our hub, a tracking link and AWB code will be dispatched via SMS and email. You can also monitor your live delivery status in real-time under the <strong className="text-primary">My Orders</strong> dashboard.</>,
        ],
    },
    {
        title: 'Damaged Outer Packages',
        points: [
            <>If the courier box appears tampered or physically damaged upon delivery, please refuse receipt from the courier executive and contact our shipping helpline immediately for priority replacement.</>,
        ],
    },
];

const ShippingPolicy = () => (
    <LegalLayout
        crumb="Shipping Policy"
        title="Shipping"
        highlight="Policy"
        subtitle="Effective Date: July 31, 2026"
        intro={<>At <strong className="text-primary">AVG MART</strong>, we ensure essential groceries, fresh produce, and core household products are packed securely and dispatched through reliable delivery networks operating nationwide and local hubs.</>}
        sections={SECTIONS}
        help={{ title: "Facing delivery delays with your shipment?", text: "Share your tracking ID with our dispatch support team.", email: "shipping@avgmart.com", button: "Track Order Support" }}
    >
        <div className="grid gap-4 sm:grid-cols-3">
            {TIMELINES.map(({ icon: Icon, time, unit, title, text }) => (
                <div key={title} className="rounded-3xl bg-white p-6 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-accent">
                        <Icon className="h-5 w-5" />
                    </span>
                    <p className="mt-4 text-3xl font-black text-primary">{time} <span className="text-sm font-bold text-accent">{unit}</span></p>
                    <h3 className="mt-2 text-sm font-extrabold text-primary">{title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500">{text}</p>
                </div>
            ))}
        </div>
    </LegalLayout>
);

export default ShippingPolicy;
