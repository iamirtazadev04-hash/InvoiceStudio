import type { Metadata } from "next";
import LegalPageLayout, {
  LegalSection,
} from "../../components/legal/LegalPageLayout";

export const metadata: Metadata = {
  title: "Cookie Policy | Invoice XD",
  description:
    "How Invoice XD uses essential authentication cookies, local storage, and analytics tags.",
};

export default function CookiePolicyPage() {
  return (
    <LegalPageLayout
      title="Cookie Policy"
      subtitle="Details on the cookies and browser storage Invoice XD uses for security, sessions, and analytics."
      lastUpdated="November 26, 2026"
      activePath="/cookie-policy"
    >
      <LegalSection title="1. What Are Cookies?">
        <p>
          Cookies are small text files stored by your browser when you visit a
          website. We use strictly necessary cookies to keep your session
          secure, along with analytics tags to understand how Invoice XD is
          used.
        </p>
      </LegalSection>

      <LegalSection title="2. Essential Cookies We Use">
        <p>
          These cookies are required for authentication and security and cannot
          be disabled when signing in:
        </p>
        <ul>
          <li>
            <strong>invoice_studio_refresh:</strong> An <code>HttpOnly</code>,{" "}
            <code>SameSite=Strict</code>, and <code>Secure</code> (in
            production) cookie that stores a rotated refresh token to keep your
            signed-in session active safely without exposing tokens to
            JavaScript.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Browser Storage (Local Storage)">
        <p>
          When you build an invoice as a guest or customize preferences in your
          browser, Invoice XD may store draft invoice state locally in your
          browser&rsquo;s storage so your work is not lost on page refresh.
        </p>
      </LegalSection>

      <LegalSection title="4. Analytics Cookies">
        <p>
          We use Google Tag Manager to understand aggregate traffic patterns,
          page performance, and feature usage so we can improve Invoice XD.
          These analytics do not read your private invoice line items or client
          records.
        </p>
      </LegalSection>

      <LegalSection title="5. Managing Cookies">
        <p>
          You can clear or block cookies anytime through your browser settings.
          Please note that blocking essential cookies will prevent you from
          staying signed in to your Invoice XD workspace.
        </p>
      </LegalSection>

      <LegalSection title="6. Contact">
        <p>
          If you have any questions about our use of cookies, contact us at{" "}
          <a href="mailto:iamirtazadev04@gmail.com">iamirtazadev04@gmail.com</a>.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
