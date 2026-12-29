import { z } from "zod/v4";

/**
 * The privacy policy and terms as the phone shows them. The wording is the website's own
 * (src/pages/PrivacyPolicy.tsx and src/pages/Terms.tsx); legal.test.ts fails when the two drift apart.
 */
export const LegalBlock = z.object({
  kind: z.enum(["heading", "subheading", "paragraph", "bullets"]),
  text: z.string(),
  items: z.array(z.string()),
});

export const LegalPage = z.object({ title: z.string(), updated: z.string(), blocks: z.array(LegalBlock) });

export type LegalPageData = z.infer<typeof LegalPage>;

export const LEGAL_PAGES: Record<"privacy" | "terms", LegalPageData> = {
  "privacy": {
    "title": "Privacy Policy",
    "updated": "Last updated: December 2025",
    "blocks": [
      {
        "kind": "heading",
        "text": "1. Introduction",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "Welcome to Jayee Express. We are committed to protecting your personal information and your right to privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our mobile application and website (collectively, the \"Platform\").",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "By using Jayee Express, you agree to the collection and use of information in accordance with this policy. If you do not agree with our policies and practices, please do not use our Platform.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "2. Information We Collect",
        "items": []
      },
      {
        "kind": "subheading",
        "text": "2.1 Personal Information You Provide",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "We collect information that you voluntarily provide when you:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Create an account (name, email address, phone number)",
          "Set up a store (store name, description, location, contact details)",
          "List products or services (product information, images, pricing)",
          "Complete a transaction (order details, delivery information)",
          "Communicate with other users (messages, inquiries)",
          "Contact our support team"
        ]
      },
      {
        "kind": "subheading",
        "text": "2.2 Information Collected Automatically",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "When you use our Platform, we may automatically collect:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Device information (device type, operating system, unique device identifiers)",
          "Usage data (pages visited, features used, time spent on the Platform)",
          "Location data (with your consent, for location-based features)",
          "Log data (IP address, browser type, access times)"
        ]
      },
      {
        "kind": "heading",
        "text": "3. How We Use Your Information",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "We use the information we collect to:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Provide, maintain, and improve our Platform",
          "Process transactions and send related information",
          "Facilitate communication between buyers and sellers",
          "Send you notifications about orders, messages, and updates",
          "Respond to your comments, questions, and support requests",
          "Monitor and analyze usage patterns to improve user experience",
          "Detect, prevent, and address technical issues and fraud",
          "Enforce our Terms of Service and protect user safety"
        ]
      },
      {
        "kind": "heading",
        "text": "4. Information Sharing",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "We may share your information in the following situations:",
        "items": []
      },
      {
        "kind": "subheading",
        "text": "4.1 With Other Users",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "When you make a purchase or inquiry, sellers can see your name and contact information necessary to complete the transaction. Similarly, buyers can see store and seller information.",
        "items": []
      },
      {
        "kind": "subheading",
        "text": "4.2 With Service Providers",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "We may share information with third-party service providers who perform services on our behalf, such as hosting, analytics, and customer support.",
        "items": []
      },
      {
        "kind": "subheading",
        "text": "4.3 For Legal Reasons",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "We may disclose information if required by law or in response to valid legal requests, or to protect our rights, privacy, safety, or property.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "5. Data Security",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "We implement appropriate technical and organizational security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. However, no method of transmission over the Internet or electronic storage is 100% secure, and we cannot guarantee absolute security.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "6. Data Retention",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "We retain your personal information for as long as your account is active or as needed to provide you services. We may also retain and use your information to comply with legal obligations, resolve disputes, and enforce our agreements.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "7. Your Rights",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "You have the right to:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Access the personal information we hold about you",
          "Request correction of inaccurate information",
          "Request deletion of your personal information",
          "Object to processing of your information",
          "Request restriction of processing",
          "Withdraw consent at any time (where applicable)"
        ]
      },
      {
        "kind": "paragraph",
        "text": "To exercise these rights, please contact us through the Report an Issue feature or email us directly.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "8. Children's Privacy",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "Jayee Express is designed for community members and is not intended for children under 16 years of age. We do not knowingly collect personal information from children under 16. If you are a parent or guardian and believe your child has provided us with personal information, please contact us.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "9. Changes to This Policy",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the \"Last updated\" date. You are advised to review this Privacy Policy periodically for any changes.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "10. Contact Us",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "If you have any questions about this Privacy Policy or our data practices, please contact us:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Through the \"Report an Issue\" feature in the app",
          "By email at: saffiretech01@gmail.com"
        ]
      },
      {
        "kind": "paragraph",
        "text": "Governing Law: This Privacy Policy is governed by the laws of the Republic of Ghana. Any disputes arising from this policy shall be subject to the exclusive jurisdiction of the courts of Ghana.",
        "items": []
      }
    ]
  },
  "terms": {
    "title": "Terms of Service",
    "updated": "Last updated: December 2025",
    "blocks": [
      {
        "kind": "heading",
        "text": "1. Acceptance of Terms",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "By accessing or using the Jayee Express platform, you agree to be bound by these Terms of Service. If you do not agree to these Terms, you may not access or use the Platform. These Terms constitute a legally binding agreement between you and Jayee Express.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "2. Description of Service",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "Jayee Express is a peer-to-peer marketplace platform designed for community members to buy and sell products and services. The Platform enables users to create stores, list products/services, browse offerings, communicate with other users, and complete transactions.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "3. User Accounts",
        "items": []
      },
      {
        "kind": "subheading",
        "text": "3.1 Registration",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "To use certain features of the Platform, you must create an account. You agree to provide accurate, current, and complete information during registration and to update such information as necessary.",
        "items": []
      },
      {
        "kind": "subheading",
        "text": "3.2 Account Responsibility",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. You must notify us immediately of any unauthorized use of your account.",
        "items": []
      },
      {
        "kind": "subheading",
        "text": "3.3 Account Eligibility",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "You must be at least 16 years old to create an account. By creating an account, you represent that you meet this age requirement and have the legal capacity to enter into these Terms.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "4. Marketplace Rules",
        "items": []
      },
      {
        "kind": "subheading",
        "text": "4.1 For Sellers",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "As a seller on Jayee Express, you agree to:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Provide accurate and complete product/service descriptions",
          "Set fair and honest prices in your country’s currency: Ghana cedis (₵) or Kenyan shillings (KSh)",
          "Fulfill orders promptly and professionally",
          "Respond to buyer inquiries in a timely manner",
          "Comply with all applicable laws and regulations",
          "Not list prohibited items (see Section 5)",
          "Maintain your store information accurately"
        ]
      },
      {
        "kind": "subheading",
        "text": "4.2 For Buyers",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "As a buyer on Jayee Express, you agree to:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Provide accurate delivery/contact information",
          "Complete payment for orders you place",
          "Communicate respectfully with sellers",
          "Report any issues through proper channels"
        ]
      },
      {
        "kind": "heading",
        "text": "5. Prohibited Items and Activities",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "The following are strictly prohibited on Jayee Express:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Illegal drugs, narcotics, or controlled substances",
          "Weapons, ammunition, or explosives",
          "Counterfeit or pirated goods",
          "Stolen property",
          "Adult content or services",
          "Alcohol and tobacco products",
          "Hazardous materials",
          "Items that infringe intellectual property rights",
          "Academic fraud services (essay writing, exam taking, etc.)",
          "Any items prohibited by Ghanaian law",
          "Fraudulent schemes or scams",
          "Harassment or threatening behavior",
          "Spam or misleading content"
        ]
      },
      {
        "kind": "heading",
        "text": "6. Store Verification",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "All stores on Jayee Express are subject to verification and approval by our administrators. Stores must meet our quality and safety standards before they can be visible to other users. We reserve the right to reject, suspend, or remove any store that violates these Terms or our community guidelines.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "7. Transactions and Payments",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "Jayee Express facilitates connections between buyers and sellers but is not a party to any transaction. All transactions are conducted directly between users. You are responsible for:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Agreeing on payment methods with the other party",
          "Ensuring safe exchange of goods/services",
          "Resolving disputes directly with the other party"
        ]
      },
      {
        "kind": "paragraph",
        "text": "Prices on the Platform are displayed in Ghana cedis (₵) for Ghana and Kenyan shillings (KSh) for Kenya. Jayee Express does not process payments directly and is not responsible for payment disputes between users.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "8. User Content",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "By posting content on Jayee Express (including product listings, images, store information, and messages), you grant us a non-exclusive, worldwide, royalty-free license to use, display, and distribute such content on our Platform. You retain ownership of your content and are responsible for ensuring it does not violate any laws or third-party rights.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "9. Messaging Guidelines",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "When using our messaging feature, you agree to:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Communicate respectfully and professionally",
          "Use messaging only for Platform-related purposes",
          "Not send spam, promotional content, or unsolicited messages",
          "Not share inappropriate or offensive content",
          "Report any abusive or suspicious messages"
        ]
      },
      {
        "kind": "heading",
        "text": "10. Account Suspension and Termination",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "We reserve the right to suspend or terminate your account at any time, with or without notice, for:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Violation of these Terms",
          "Fraudulent or illegal activity",
          "Behavior that harms other users or the Platform",
          "Any other reason we deem necessary to protect our community"
        ]
      },
      {
        "kind": "paragraph",
        "text": "Upon suspension, you will be immediately logged out and unable to access the Platform until the suspension is lifted.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "11. Limitation of Liability",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "Jayee Express is a platform that connects buyers and sellers. We are not responsible for:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "The quality, safety, or legality of items listed",
          "The accuracy of listings or user content",
          "The ability of sellers to sell or buyers to pay",
          "Any disputes between users",
          "Any losses or damages arising from transactions"
        ]
      },
      {
        "kind": "paragraph",
        "text": "To the maximum extent permitted by law, Jayee Express shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising from your use of the Platform.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "12. Dispute Resolution",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "If you have a dispute with another user, we encourage you to resolve it directly with them. If you are unable to resolve the dispute, you may report it to us through the \"Report an Issue\" feature. We will review reports and may take action, but we are not obligated to mediate or resolve disputes between users.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "13. Intellectual Property",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "The Jayee Express name, logo, and all related trademarks, service marks, and logos are the property of Jayee Express. You may not use our intellectual property without our prior written consent. The Platform and its original content, features, and functionality are owned by Jayee Express and are protected by copyright, trademark, and other intellectual property laws.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "14. Changes to Terms",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "We reserve the right to modify these Terms at any time. We will notify you of any changes by posting the new Terms on this page and updating the \"Last updated\" date. Your continued use of the Platform after such changes constitutes your acceptance of the new Terms.",
        "items": []
      },
      {
        "kind": "heading",
        "text": "15. Contact Us",
        "items": []
      },
      {
        "kind": "paragraph",
        "text": "If you have any questions about these Terms, please contact us:",
        "items": []
      },
      {
        "kind": "bullets",
        "text": "",
        "items": [
          "Through the \"Report an Issue\" feature in the app",
          "By email at: saffiretech01@gmail.com"
        ]
      },
      {
        "kind": "paragraph",
        "text": "Governing Law: These Terms are governed by the laws of the Republic of Ghana. Any disputes arising from these Terms shall be subject to the exclusive jurisdiction of the courts of Ghana.",
        "items": []
      }
    ]
  }
};
