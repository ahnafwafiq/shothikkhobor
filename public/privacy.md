# Privacy Policy

_Last Updated: December 9, 2026_

Your privacy matters to us. This Privacy Policy explains what information **Shothik Khobor** collects when you use our fact-checking and media bias analysis tools, how that information is processed by third-party infrastructure, and how you can request removal of submitted content.

---

## 1. Information We Collect

Shothik Khobor is designed to work without requiring user registration or personal accounts. However, when you submit a query, the Platform processes the following data:

- **User-Submitted News Inputs:** News headlines, text claims, article URLs, and news photocard images that you voluntarily submit for analysis.
- **Generated Report Data:** Extracted text from uploaded photocards, matched news headlines, bias spectrum placements, and loaded-phrase analyses linked to your query.
- **Anti-Bot & Security Telemetry:** Automated browser and interaction signals processed via **Firebase App Check** and **Google reCAPTCHA v3** to verify that requests originate from genuine human sessions rather than automated bots.
- **Standard Technical Logs:** Basic server request metadata (such as IP address, browser user-agent, and timestamps) processed transiently by our hosting provider (Vercel) for security, error monitoring, and abuse prevention.

> **Important Notice on Uploads:** Please do not upload images containing personal photos, private chat screenshots, phone numbers, IDs, or sensitive personal data. Only upload publicly shared news photocards or articles.

## 2. How We Use Collected Information

We use the information above strictly to:

- Extract text and visual context from submitted news photocards and article URLs.
- Fetch matching Bangladeshi and international news coverage via live RSS and search tools.
- Generate accuracy evaluations, story-specific bias graphs, and highlighted phrase analyses.
- Cache completed reports so repeat searches on the same news story load faster and avoid redundant processing.
- Protect the Platform, storage buckets, and AI APIs against spam, scraping, and automated abuse.

We do not sell your personal data, run invasive behavioral ad tracking, or build personal political profiles of visitors.

## 3. Report Caching & Shareable Links

To improve speed and manage processing resources, completed analysis reports—including the submitted headline or extracted claim, matched outlet coverage, and analyzed article excerpts—are stored in our database and assigned a unique URL (e.g., `https://shothikkhobor.vercel.app/bias/[id]` or `https://shothikkhobor.vercel.app/report/[id]`). Anyone who has that specific report URL, or another user searching the same news event within our cache window, may view that cached report.

## 4. Third-Party Services & Data Processors

To deliver real-time analysis, Shothik Khobor transmits submitted content and technical tokens to trusted third-party infrastructure providers, each governed by its own privacy policy:

- **Google Firebase (Firestore, Cloud Storage & App Check):** Stores uploaded photocard images and cached analysis reports, and validates client requests.
- **Google Gemini API & Google Search Grounding:** Processes submitted headlines, article excerpts, and uploaded photocard images to perform optical character recognition (OCR), fact verification, and media bias analysis. *(Under paid API billing tiers, Google generally does not use API prompts or uploaded media to train its general models, though standard abuse-monitoring retention may apply per Google's API terms.)*
- **Google reCAPTCHA v3:** Evaluates submissions in the background to prevent automated abuse. This site is protected by reCAPTCHA and the Google [Privacy Policy](https://policies.google.com/privacy) and [Terms of Service](https://policies.google.com/terms) apply.
- **Google News RSS & Favicon Services:** Used to retrieve public news headlines and display publisher icons.
- **Vercel:** Hosts the web application and processes standard server request logs.

## 5. Data Retention & Removal Requests

- **Uploaded Images:** News photocard images uploaded to Firebase Cloud Storage are retained only as long as needed to display or verify associated reports and may be purged periodically to manage storage.
- **Cached Reports:** Cached bias and fact-check reports may remain stored in Firestore to support shareable links and faster repeat lookups, though older reports may be archived or deleted periodically.
- **Deletion Requests:** If you accidentally uploaded sensitive personal information inside an image or believe a cached report contains private data, email us at [ahnafwafiq1@gmail.com](mailto:ahnafwafiq1@gmail.com) with the report URL or submission details, and we will review and remove it promptly.

## 6. Data Security

We implement reasonable technical safeguards—including HTTPS encryption in transit, Firebase App Check enforcement, server-side input validation, and restricted database access rules—to protect stored images and reports. Because no internet transmission or cloud storage system is completely invulnerable, we cannot promise absolute security.

## 7. Children's Privacy

Shothik Khobor is a general-audience news literacy tool and is not intended to knowingly collect personal information from children under the age of 13 (or the applicable digital consent age in your jurisdiction). If you believe personal data from a minor was inadvertently uploaded, please contact us for prompt deletion.

## 8. Updates to This Policy

We may update this Privacy Policy as we add features or adjust third-party integrations. Any changes will be posted on this page with a revised **Effective Date**.

## 9. Contact Us

If you have questions about this Privacy Policy or how data is handled on Shothik Khobor, reach out at:

- **Email:** [ahnafwafiq1@gmail.com](mailto:ahnafwafiq1@gmail.com)
- **Website:** [https://shothikkhobor.vercel.app/](https://shothikkhobor.vercel.app/)
- **Location:** Dhaka, Bangladesh