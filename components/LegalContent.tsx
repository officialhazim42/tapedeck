import { SITE, type LegalSlug } from "@/lib/site";

const Mail = () => <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;
const Portfolio = () => <a href={SITE.portfolio} target="_blank" rel="noopener noreferrer">haxim.vercel.app</a>;

const MIT = `MIT License

Copyright (c) 2026 ${SITE.owner}

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

const CONTENT: Record<LegalSlug, React.ReactNode> = {
  privacy: (
    <>
      <p>No accounts, analytics, advertising or tracking scripts.</p>
      <h3>What is stored</h3>
      <ul>
        <li><b>Conversion history:</b> title (or your file name), thumbnail address, format, status and time, linked to a random session ID. Deleted after 24 hours, or at once with “Erase all”.</li>
        <li><b>Files:</b> uploaded videos are deleted when conversion ends. Results are deleted after a short period (60 minutes by default). Cleanup runs every few minutes.</li>
        <li><b>Cache:</b> public YouTube video details for up to one hour; job status for a few minutes.</li>
        <li><b>Rate limiting:</b> a keyed hash of your IP address and request times, for about one minute.</li>
      </ul>
      <h3>Cookies</h3>
      <p><code>sid</code> and <code>csrf</code> (24 hours, security and history) and <code>theme</code> (1 year, your display choice). All are HttpOnly, Secure and SameSite=Lax.</p>
      <h3>Logs and third parties</h3>
      <p>The application logs errors, which can include technical output from the conversion tools. The hosting provider or web server may keep access logs with IP addresses. When real YouTube mode is on, the server contacts YouTube to fetch the video you ask for and its thumbnail.</p>
      <p>Privacy requests: <Mail />.</p>
    </>
  ),
  terms: (
    <>
      <p>By using {SITE.name} you agree to these terms.</p>
      <h3>Copyright and fair use</h3>
      <p>Convert only content you own, content in the public domain or under a licence that allows it, or content you have permission to copy. Fair use and fair dealing are limited, depend on your country and are your responsibility. YouTube’s Terms of Service restrict downloading; you must follow them. This service is not affiliated with YouTube or Google and does not bypass DRM.</p>
      <h3>Acceptable use</h3>
      <p>No infringement, unlawful material, attempts to evade limits, or attacks on the service. Access may be restricted for abuse.</p>
      <h3>No warranty</h3>
      <p>The service is provided “as is”, may change or stop at any time, and liability is limited to the extent the law allows.</p>
      <h3>Copyright complaints and contact</h3>
      <p>Send the work, the link concerned and your authority to act to <Mail />.</p>
    </>
  ),
  refund: (
    <>
      <p><b>{SITE.name} is 100% free.</b> There are no paid tiers, subscriptions or charges, so there is nothing to refund.</p>
      <p>No donations are collected today. If optional donations or supporter contributions are added later, they will be voluntary, will not unlock features, and will be handled by a named payment provider. A mistaken or duplicate contribution can be refunded on request within 14 days. This page will be updated before any payment is accepted.</p>
      <p>If you were charged by anyone claiming to be this service, write to <Mail />.</p>
    </>
  ),
  license: <><p>The source code is released under the MIT License. It does not grant any rights to content you convert. Dependencies keep their own licences.</p><pre>{MIT}</pre></>,
  about: (
    <>
      <p>{SITE.name} is a free converter built by {SITE.owner}, with a hi-fi deck interface.</p>
      <p>Email: <Mail /></p>
      <p>Portfolio: <Portfolio /></p>
    </>
  ),
};

export default function LegalContent({ slug }: { slug: LegalSlug }) {
  return <div className="legal">{CONTENT[slug]}<p className="muted">Last updated {SITE.updated}.</p></div>;
}
