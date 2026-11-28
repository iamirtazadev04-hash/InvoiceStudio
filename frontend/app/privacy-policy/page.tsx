import type { Metadata } from "next";
import LegalPageLayout, {
  LegalSection,
} from "../../components/legal/LegalPageLayout";

export const metadata: Metadata = {
  title: "Privacy Policy | Invoice XD",
  description:
    "How Invoice XD collects, uses, stores, and protects your account, client, and invoice data.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      subtitle="How Invoice XD handles your account, client records, and invoice data with transparency and care."
      lastUpdated="November 26, 2026"
      activePath="/privacy-policy"
    >
      <LegalSection title="1. Information We Collect">
        <p>
          When you use Invoice XD, we collect only the information needed to
          provide invoicing, client management, and account security:
        </p>
        <ul>
          <li>
            <strong>Account information:</strong> Name, email address,
            password (hashed using Argon2id), and authentication provider
            identifiers if you sign in with Google or GitHub.
          </li>
          <li>
            <strong>Workspace &amp; invoice data:</strong> Business name, logo,
            branding preferences, client contact details, line items, taxes,
            discounts, and invoice statuses you create.
          </li>
          <li>
            <strong>Technical &amp; security data:</strong> IP address, browser
            type, session identifiers, and rate-limiting logs used to protect
            your account from unauthorized access.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="2. How We Use Your Data">
        <p>We use your information strictly to operate and improve Invoice XD:</p>
        <ul>
          <li>Generate, save, export, and share invoices on your behalf.</li>
          <li>
            Authenticate your sessions, send email verification or password
            reset links, and deliver invoice emails when you configure SMTP.
          </li>
          <li>
            Enforce workspace isolation so only authorized members of your
            organization can access your records.
          </li>
          <li>
            Monitor service reliability and measure aggregate product usage.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Guest Mode vs. Signed-In Accounts">
        <p>
          You can create and download invoices without creating an account. When
          using Invoice XD without signing in, your draft data stays in your
          browser and is not saved to our servers unless you choose to register
          and save it to your workspace.
        </p>
      </LegalSection>

      <LegalSection title="4. Data Security &amp; Encryption">
        <p>
          We protect your data with industry-standard safeguards, including
          HTTPS encryption in transit, Argon2id password hashing, SHA-256 hashed
          refresh and reset tokens, AES-256-GCM encryption for stored SMTP
          credentials, and strict organization-scoped database queries.
        </p>
      </LegalSection>

      <LegalSection title="5. Third-Party Services">
        <p>
          Invoice XD relies on trusted infrastructure and authentication
          providers (such as Google/GitHub via Firebase Authentication for
          social sign-in, and Google Tag Manager for analytics). We never sell
          your personal or client data to third parties.
        </p>
      </LegalSection>

      <LegalSection title="6. Data Retention &amp; Your Rights">
        <p>
          You may update or delete your client records, invoices, and workspace
          settings at any time from your dashboard. To request full account
          deletion or ask questions about your data, contact us at{" "}
          <a href="mailto:iamirtazadev04@gmail.com">iamirtazadev04@gmail.com</a>.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
