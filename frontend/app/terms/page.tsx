import type { Metadata } from "next";
import LegalPageLayout, {
  LegalSection,
} from "../../components/legal/LegalPageLayout";

export const metadata: Metadata = {
  title: "Terms of Service | Invoice XD",
  description:
    "The terms and conditions governing your use of Invoice XD invoicing and workspace tools.",
};

export default function TermsPage() {
  return (
    <LegalPageLayout
      title="Terms of Service"
      subtitle="Clear, straightforward terms for using Invoice XD to create, manage, and send invoices."
      lastUpdated="November 26, 2026"
      activePath="/terms"
    >
      <LegalSection title="1. Acceptance of Terms">
        <p>
          By accessing or using Invoice XD, you agree to be bound by these Terms
          of Service and our Privacy Policy. If you are using Invoice XD on
          behalf of a business or organization, you confirm that you have
          authority to bind that organization to these terms.
        </p>
      </LegalSection>

      <LegalSection title="2. Use of the Service">
        <p>
          Invoice XD provides tools for creating, customizing, exporting, and
          managing invoices and client records. You agree to use the service only
          for lawful business purposes and not to:
        </p>
        <ul>
          <li>
            Send spam, fraudulent invoices, phishing links, or misleading
            payment requests.
          </li>
          <li>
            Attempt to bypass authentication, rate limits, or organization
            isolation controls.
          </li>
          <li>
            Reverse engineer, overload, or disrupt the availability of the
            platform.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Accounts &amp; Security">
        <p>
          You are responsible for maintaining the confidentiality of your login
          credentials and for all activity under your workspace. Notify us
          immediately if you suspect unauthorized access to your account.
        </p>
      </LegalSection>

      <LegalSection title="4. Your Content &amp; Invoices">
        <p>
          You retain full ownership of all business details, logos, client
          records, and invoice content you upload or generate on Invoice XD. You
          are solely responsible for the accuracy of your tax calculations,
          legal compliance, and billing terms on invoices sent to your clients.
        </p>
      </LegalSection>

      <LegalSection title="5. Service Availability &amp; Changes">
        <p>
          We strive to keep Invoice XD fast, accurate, and continuously
          available, but we do not guarantee uninterrupted uptime. Features may
          be updated, improved, or modified over time.
        </p>
      </LegalSection>

      <LegalSection title="6. Limitation of Liability">
        <p>
          Invoice XD is provided &ldquo;as is&rdquo; without warranties of any
          kind. To the fullest extent permitted by law, Invoice XD is not liable
          for indirect, incidental, or consequential damages, including lost
          revenue, unpaid client invoices, or tax penalties arising from your
          use of the platform.
        </p>
      </LegalSection>

      <LegalSection title="7. Contact">
        <p>
          Questions about these Terms? Reach out at{" "}
          <a href="mailto:iamirtazadev04@gmail.com">iamirtazadev04@gmail.com</a>.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
