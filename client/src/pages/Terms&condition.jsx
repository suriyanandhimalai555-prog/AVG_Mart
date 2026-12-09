import React from 'react';
import LegalLayout from '../components/LegalLayout';

const SECTIONS = [
    {
        title: 'User Account & Security',
        points: [
            <>You must be at least 18 years old or under adult supervision to transact on AVG MART.</>,
            <>Users are solely responsible for maintaining the confidentiality of their account credentials, login passwords, and activity performed under their account profile.</>,
            <>AVG MART reserves the right to terminate accounts, decline orders, or remove content at its sole discretion if fraud or breach of terms is suspected.</>,
        ],
    },
    {
        title: 'Products & Pricing',
        points: [
            <>We strive to ensure all groceries, fresh essentials, and consumer product details and prices are accurate. However, errors may occur.</>,
            <>Prices listed are inclusive of applicable taxes. Delivery and convenience fees are calculated at checkout prior to final payment.</>,
            <>AVG MART reserves the right to correct pricing errors and cancel orders resulting from system or technical glitches, even if order confirmation was generated.</>,
        ],
    },
    {
        title: 'Payments & Gateway Safety',
        points: [
            <>All transactions are processed through encrypted 100% secure payment gateways (UPI, Cards, NetBanking, Wallets). AVG MART does not store full credit card numbers or banking secrets on server databases.</>,
        ],
    },
    {
        title: 'Return & Replacement Protocol',
        points: [
            <>Products can be returned or replaced within <strong className="text-primary">14 days of delivery</strong> under our Hassle-Free Guarantee, provided items remain in original packaging with intact tags.</>,
        ],
    },
    {
        title: 'Intellectual Property',
        points: [
            <>All logos, brand assets, UI layouts, source code, and website media are protected IP owned by AVG MART. Unapproved commercial reproduction or scraping is strictly forbidden.</>,
        ],
    },
];

const TermsCondition = () => (
    <LegalLayout
        crumb="Terms & Conditions"
        title="Terms &"
        highlight="Conditions"
        subtitle="Effective Date: July 31, 2026"
        intro={<>Welcome to <strong className="text-primary">AVG MART</strong>. By browsing, accessing, or placing an order through our platform (https://avgmart.com/), you acknowledge that you have read, understood, and agreed to be bound by the following terms, conditions, and operational policies.</>}
        sections={SECTIONS}
        help={{ title: "Have queries about our terms?", text: "Reach out directly to our support desk team.", email: "support@avgmart.com", button: "Contact Legal Desk" }}
    />
);

export default TermsCondition;
