/**
 * All marketing copy lives here. "{brand}" is replaced with the active brand name when rendered, so a
 * white-labeled site says its own name. Edit freely; nothing else in the site hard-codes wording.
 */
export type Item = { title: string; text: string };
export type Block = { title: string; intro?: string; items: Item[]; cols?: 2 | 3 };
export type FeaturePage = { slug: string; label: string; title: string; intro: string; cta: string; icon: "automations" | "data-room" | "email" | "forms" | "valuation" | "esign"; blocks: Block[]; teaser: string };

export const nav = {
  brokers: [
    { href: "/brokers", label: "Overview" },
    { href: "/brokers/automations", label: "Automations" },
    { href: "/brokers/data-room", label: "Data Room" },
    { href: "/brokers/email-marketing", label: "Email Marketing" },
    { href: "/brokers/smart-forms", label: "Smart Forms" },
    { href: "/brokers/automated-valuations", label: "Automated Valuations" },
    { href: "/brokers/e-signatures", label: "E-Signatures" },
  ],
  main: [{ href: "/buyers", label: "Buyers" }, { href: "/sellers", label: "Sellers" }, { href: "/marketplace/listings", label: "Marketplace" }, { href: "/blog", label: "Blog" }],
};

export const home = {
  hero: { title: "Everything You Need to Sell or Buy a Business", text: "Streamline deal flow, uncover opportunities, connect with the right people, and close, all on the platform built for buying and selling businesses.", cta: "Talk to Sales" },
  brokers: { eyebrow: "Business Brokers", title: "Tools To Enhance Your Process", text: "Our comprehensive suite of tools helps you manage every aspect of your business brokerage workflow.", cta: "Explore {brand} for Brokers" },
  buyers: { eyebrow: "Business Buyer", title: "Find, Fund And Buy A Business All In One Place", text: "Access thousands of listings, connect with the right people, get funding, and manage the entire process, start to finish, in one simple workspace.", cta: "Explore {brand} for Buyers",
    items: [
      { title: "New Listings Daily", text: "New businesses to buy are added daily across industries and locations, making it easier to buy the right business for you." },
      { title: "Get Notified First", text: "When you fill out a Buyer Profile, you're matched with the most relevant listings based on your search criteria." },
      { title: "Sign NDAs Instantly", text: "With the Marketplace, buyers can browse listings, sign NDAs instantly, and get immediate access to confidential information." },
    ] },
  sellers: { eyebrow: "Sellers", title: "Always Know Your Company's Value", text: "{brand} gives business owners instant access to their company's valuation, free of charge. Our valuation software connects with your accounting tools, so you always know what your business is worth.", cta: "Explore {brand} for Sellers",
    items: [{ title: "Industry Multiples", text: "Understand how similar businesses are valued." }, { title: "Market Insights", text: "Stay informed about acquisitions in your industry and region." }] },
  proof: { title: "See How {brand} Helped Close Thousands Of Business Deals", text: "Trusted by business brokers, sellers, and buyers to simplify every step, from listing to closing", cta: "Talk to Sales" },
  closing: "Where Buying and Selling a Business Comes Together",
};

export const brokersOverview = {
  title: "A CRM Designed for How Business Brokers Work", text: "A comprehensive suite of tools for business brokers to source, list, track, automate, and close deals.", cta: "Talk to Sales",
  sections: [
    { slug: "automations", title: "Streamline deal flow with Automations", text: "Built for the modern business broker. Send NDAs, buyer profiles, and CIMs automatically. Set reminders, automate follow-ups, and focus on closing deals, not managing paperwork.", bullets: [["NDAs", "Automatically send NDAs when prospects inquire on any major listing site."], ["CIMs", "Flexible CIM delivery: automate it or send manually for each listing."]] },
    { slug: "email-marketing", title: "Email Marketing", text: "Reach the right contacts with email campaigns designed for business brokers.", bullets: [["Targeted", "Query contacts by contact type, industry, location, and search criteria."], ["Templates", "Select a professional template and customize your messages."], ["Scheduled", "Schedule campaigns and test them before sending."]] },
    { slug: "data-room", title: "Data Room", text: "Manage a confidential sale process with built-in security and control, using dedicated data rooms to keep documents organized and secure.", bullets: [["Organized", "Upload documents directly into folders."], ["Requests", "Easily request documents from sellers and key contacts."], ["Control", "Control access to specific documents to share with buyers and lenders."]] },
    { slug: "automated-valuations", title: "Automated Valuations", text: "Get fast, data-driven valuations with greater accuracy and efficiency without the manual work.", bullets: [["Structured", "Instantly process and structure financial statements."], ["Benchmarks", "Get real-time valuation benchmarks based on market data."], ["Ranges", "Generate a clear valuation range to guide pricing and negotiations."]] },
    { slug: "e-signatures", title: "E-Signatures", text: "Build, send, sign, and manage all your agreements in a single place.", bullets: [["Built in", "E-signatures right inside your CRM."], ["Pre-filled", "Automate signatures with pre-filled contact details."], ["Stored", "Send, sign, and store, all in one place."]] },
    { slug: "smart-forms", title: "Smart Forms", text: "Capture data seamlessly and auto-populate your CRM with smart, easy-to-fill forms that turn information into action.", bullets: [["Embed", "Embed forms on your website to capture leads automatically."], ["Actionable", "Actionable insights, not static forms."], ["Fast", "Capture leads, auto-fill your CRM, and act fast."]] },
  ],
};

export const featurePages: FeaturePage[] = [
  { slug: "automations", label: "Automations", icon: "automations", title: "Automations", teaser: "Automatically send NDAs, Buyer Profiles, and CIMs; set reminders to keep deals moving.", cta: "Schedule Demo",
    intro: "Streamline how you collect and manage buyer and seller information. {brand} helps business brokers automate repetitive tasks and turn data into action.",
    blocks: [
      { title: "NDA Follow-Up, On Autopilot", intro: "Ensure every interested buyer signs quickly, with zero manual steps.", items: [{ title: "Auto-Send on Inquiry", text: "Automatically send NDAs when a business buyer inquires, so you can act fast." }, { title: "Drip Follow-Ups", text: "Keep business buyers engaged with automated follow-ups on unsigned NDAs." }, { title: "Automated Tracking & Inquiry Tagging", text: "Track activity and tag inquiries automatically, for full visibility into every deal." }] },
      { title: "Smarter CIM Delivery", intro: "Share CIMs strategically and follow up with confidence.", items: [{ title: "Flexible Sending Options", text: "Choose to send CIMs automatically or manually per listing." }, { title: "Drip Follow-Ups", text: "Keep deals warm with smart sequences that follow up after files are released." }, { title: "Instant Notifications", text: "Get alerted the moment an NDA is signed, so you can take action fast." }] },
    ] },
  { slug: "data-room", label: "Data Room", icon: "data-room", title: "Data Room", teaser: "Confidential, organized document storage for each company.", cta: "Schedule Demo",
    intro: "Keep sensitive documents structured and accessible in one secure place, for every listing.",
    blocks: [
      { title: "Organized and Deal-Ready", items: [{ title: "Company-Specific Rooms", text: "Each listing comes with its own dedicated data room." }, { title: "Structured Folder Templates", text: "Pre-built layouts help you stay consistent across deals." }, { title: "Easy Upload & Sharing", text: "Add files and share with a click, no extra tools needed." }] },
      { title: "Total Visibility and Control", items: [{ title: "Granular Access Controls", text: "Share only the folders each buyer needs to see." }, { title: "Activity Tracking", text: "See which buyers have been released files and when." }, { title: "Time-Limited Links", text: "Protect sensitive materials with expiration dates on every buyer's access." }] },
    ] },
  { slug: "email-marketing", label: "Email Marketing", icon: "email", title: "Email Marketing", teaser: "Targeted campaigns to reach buyers and sellers.", cta: "Schedule Demo",
    intro: "Send campaigns that resonate by reaching the right audience with the right message.",
    blocks: [
      { title: "Highly Targeted Outreach", items: [{ title: "Targeted by industry", text: "Reach business buyers in your target industry with relevant content." }, { title: "Targeted by geography", text: "Target business buyers by location and deliver content that drives engagement." }, { title: "Targeted by listing", text: "Email everyone who inquired on a specific listing with price changes or updates." }] },
      { title: "Deliverability You Can Trust", intro: "Your emails are only effective if they're seen.", items: [{ title: "Sending limits", text: "Built-in throttling helps protect your domain's reputation." }, { title: "Unsubscribe built in", text: "Every campaign includes a one-click unsubscribe that's honored automatically." }, { title: "Bounce tracking", text: "See exactly which messages bounced, and stop sending to them." }] },
      { title: "Keep Contacts Updated", intro: "With a few clicks, send personalized campaigns for:", items: [{ title: "Price Changes", text: "Tell interested buyers when a listing's price moves." }, { title: "Tombstone Announcements", text: "Announce a just-sold listing to build trust with sellers." }, { title: "Back on the Market", text: "Re-engage buyers when a deal falls through." }] },
    ] },
  { slug: "smart-forms", label: "Smart Forms", icon: "forms", title: "Smart Forms", teaser: "Collect buyer and seller details without the back-and-forth.", cta: "Schedule Demo",
    intro: "Capture data seamlessly and auto-populate your CRM with smart, easy-to-fill forms.",
    blocks: [
      { title: "Smart, Purpose-Built Forms", intro: "Get started with pre-built forms:", items: [{ title: "Contact Us", text: "Capture inquiries from sellers who want to work with you." }, { title: "Buyer Profile", text: "Collect, store, and search detailed buyer information." }, { title: "Seller Profile", text: "Get a complete view of a seller's business with structured data collection." }] },
      { title: "Seamless Integration", intro: "Capture information from every touchpoint:", items: [{ title: "Web", text: "Share a public link to capture leads automatically." }, { title: "Email", text: "Send forms in email campaigns to collect information effortlessly." }, { title: "CRM", text: "Everything syncs to your CRM, so data is always organized and searchable." }] },
    ] },
  { slug: "automated-valuations", label: "Automated Valuations", icon: "valuation", title: "Automated Valuations", teaser: "Fast, data-driven valuations.", cta: "Schedule Demo",
    intro: "Speed up your process with valuations that are quick, consistent, and data-backed.",
    blocks: [
      { title: "Instant Insights, No Spreadsheets Required", items: [{ title: "Speed", text: "Instantly process and structure financial statements." }, { title: "Confidence", text: "Generate a clear valuation range to guide pricing and negotiations." }, { title: "Real-Time Updates", text: "Get valuation benchmarks based on market data." }] },
      { title: "Accuracy You Can Trust", items: [{ title: "Predictive Intelligence", text: "Adapts to industry-specific trends and patterns." }, { title: "Error Reduction", text: "Eliminate manual entry and outdated templates." }, { title: "Broker-Tuned Results", text: "Calibrated for the nuances of small business valuations." }] },
    ] },
  { slug: "e-signatures", label: "E-Signatures", icon: "esign", title: "E-Signatures", teaser: "Signing from anywhere.", cta: "Schedule Demo",
    intro: "Move deals forward without switching tools or chasing paperwork.",
    blocks: [
      { title: "Streamlined Workflow, Fewer Delays", items: [{ title: "Direct Sending", text: "Send documents directly from listings, contacts, or deal pipelines." }, { title: "Create Templates", text: "Store your company's e-signature templates so they're ready to send anytime." }, { title: "Automated Nudges", text: "Set reminders that follow up for you, so nothing falls through the cracks." }] },
      { title: "Secure & Auditable Signing", items: [{ title: "Audit Trail", text: "Every signature records the signer's name, time, and network address." }, { title: "Safe Storage", text: "Documents are stored securely with role-based access controls." }, { title: "Works on any device", text: "Buyers sign from their phone or computer with no account needed." }] },
    ] },
];

export const buyersPage = {
  title: "The fastest way to find and buy a business", text: "Thousands of listings for sale. {brand} is built to streamline the buying and selling process by bringing transparency to all parties involved.", cta: "Find Businesses for Sale",
  blocks: [
    { title: "New listings arriving daily", intro: "Fresh opportunities, updated daily, straight from top brokers.", items: [{ title: "Real-Time Inventory", text: "New listings added daily by leading business brokers." }, { title: "Direct-from-CRM Data", text: "See the most current pricing and financials, updated at the source." }, { title: "Nationwide Coverage", text: "Access deals across industries and geographies, all in one place." }] },
    { title: "Get notified first", intro: "Early alerts mean faster action and fewer missed deals.", items: [{ title: "Instant Notifications", text: "Get alerts the moment new listings go live." }, { title: "Direct Broker Access", text: "Your inquiry goes straight into the broker's CRM for faster follow-up." }, { title: "Priority Visibility", text: "See listings before they appear on other platforms." }] },
    { title: "Track listings & documents", intro: "Keep track of everything so you don't have to.", items: [{ title: "Listing History", text: "View a full record of every listing you've engaged with." }, { title: "Document Tracking", text: "See which files you've received and when." }, { title: "NDA Status", text: "Easily track which deals you've signed NDAs for and what's still pending." }] },
    { title: "Sign NDAs instantly", intro: "Browse, sign, and move forward, without the paperwork drag.", items: [{ title: "Sign In Seconds", text: "Complete NDAs directly from the listing in just a few clicks." }, { title: "Immediate Notification", text: "Brokers are alerted as soon as you sign." }, { title: "Faster Deal Flow", text: "Eliminate delays and keep momentum going." }] },
  ] as Block[],
  financing: { title: "SBA 7(a) Financing, Simplified", text: "Get paired with a lender experienced in SBA 7(a) loans to help get your deal across the finish line quickly.", items: [{ title: "Streamlined", text: "Financing built to make buying a small or medium-sized business simpler, faster, and more accessible." }, { title: "End-to-End Support", text: "From inquiry to closing, take the next step with confidence." }], cta: "Schedule a Call Today" },
  steps: [["Search for listings", "Filter listings based on your search criteria to find businesses that match your target."], ["Sign NDAs", "Sign NDAs directly and automatically notify the listing owner."], ["Unlock listing files", "Relevant information is unlocked for you."], ["Track progress", "See where you are in the deal process at every step."]] as [string, string][],
};

export const sellersPage = {
  title: "Always know your company's value", text: "{brand} gives business owners instant access to their company's valuation, free of charge. Our valuation software connects with your accounting tools, so you always know what your business is worth.", cta: "Get a Free Valuation",
  market: { title: "Understand your position in the market", text: "See how your valuation compares to industry benchmarks and track real-time acquisition trends in your sector.", items: [{ title: "Industry multiples", text: "Understand how similar businesses are valued." }, { title: "Market insights", text: "Stay informed about acquisitions in your industry and region." }] },
  brokers: { title: "Work with the top business brokers", text: "Our network includes brokers who specialize in:", items: [{ title: "Local Market Knowledge", text: "Work with professionals who understand your region." }, { title: "Proven Success", text: "Choose from brokers with a strong track record of closing deals." }] },
  marketplace: { title: "A marketplace built for selling businesses", text: "List your business discreetly and connect with pre-vetted buyers, while staying anonymous and in control of the process." },
  journey: [["Find out value and market dynamics", "Get a clear understanding of what your business is worth with a professional valuation and market analysis."], ["Is a broker right for you?", "Decide whether to sell on your own or work with an experienced business broker to maximize value."], ["Collect documents and build marketing material", "Create a compelling deal book to attract serious buyers while protecting sensitive details."], ["Confidentially market", "List your business confidentially and connect with pre-vetted buyers."], ["Vet buyer interest", "Screen and connect with potential buyers to make sure they're the right fit."], ["Letter of Intent (LOI)", "Secure LOIs from interested buyers, outlining key deal terms before due diligence."], ["Due diligence", "The buyer reviews financials, operations, and legal documents to verify performance and risks."], ["Purchase agreement", "Negotiate and execute the Purchase Agreement, formalizing the terms of the sale."], ["Transfer", "Complete the final steps, including financing, contracts, and legal approvals, to transfer the business to the new owner."]] as [string, string][],
  closing: { title: "Ready to Sell A Business?", text: "Get started with {brand} today and see how we can help you sell a business.", button: "Talk to {brand}" },
};

export const salesPage = { title: "Speak with an expert", text: "We'll build integrations for you and your team to make your transition painless." };
