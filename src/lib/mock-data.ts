export const currentUser = { name: "George Wellmer", email: "george+prod@tupelosmb.com", initials: "GW", role: "Admin" as const };

export const team = ["George Wellmer", "zac", "Sam Silsbye"];

export type Tone = "gray" | "green" | "blue" | "orange" | "red" | "purple" | "pink" | "yellow";

export const companyStages = ["Outreach", "Pitched", "Valuation", "Listing Agreement", "Prepping Listing"];
export const listingStages = ["Listed", "LOI", "Escrow", "Purchase Agreement", "Sold", "Withdrawn"];
export const inquiryStages = ["NDA Sent", "NDA Signed", "CIM Released", "Meeting", "LOI", "Under Contract", "Sold"];

export const stageTone: Record<string, Tone> = {
  Outreach: "blue", Pitched: "purple", Valuation: "yellow", "Listing Agreement": "orange", "Prepping Listing": "pink",
  Listed: "green", LOI: "blue", Escrow: "purple", "Purchase Agreement": "orange", Sold: "gray", Withdrawn: "red",
  "NDA Sent": "yellow", "NDA Signed": "blue", "CIM Released": "purple", Meeting: "pink", "Under Contract": "orange",
};

export const tasks = [
  { id: 1, title: "Call Sam", due: "Jun 26 2025", assignee: "zac", contact: "Sam Silsbye", company: "Big Blue Roofing" },
  { id: 2, title: "Email Kyle", due: "Jul 7 2025", assignee: "George Wellmer", contact: "Kyle Summers", company: "Polar Cooling" },
  { id: 3, title: "Call Bill", due: "Aug 4 2025", assignee: "George Wellmer", contact: "Bill Wellmer", company: "Bill's Plumbing" },
  { id: 4, title: "Call to get PFS", due: "Oct 9 2025", assignee: "George Wellmer", contact: "Lorilee Lorrie", company: "" },
  { id: 5, title: "Post the full interview with Dan", due: "Nov 30 2025", assignee: "George Wellmer", contact: "", company: "" },
  { id: 6, title: "Send LOI draft to buyer", due: "Dec 2 2025", assignee: "zac", contact: "Rick James", company: "Big Blue Roofing" },
];

const months = ["Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb"];
const inqVals = [3, 2, 1, 1, 1, 4, 0, 3, 0, 0, 1, 1];
const soldVals = [0, 750000, 0, 0, 900000, 0, 3000000, 0, 0, 0, 0, 0];
const sites = ["BizBuySell", "BusinessBroker.net", "DealStream", "BizBen", "Direct"];
export const inquiriesChart = months.map((m, i) => ({
  month: m, total: inqVals[i],
  ...Object.fromEntries(sites.map((s, k) => [s, k === 0 ? Math.ceil(inqVals[i] / 2) : k === 1 ? Math.floor(inqVals[i] / 2) : 0])),
}));
export const soldChart = months.map((m, i) => ({ month: m, total: soldVals[i] }));
export const inquirySites = sites;

export const dealFlow = {
  active: { value: 41967734, count: 20 },
  underContract: { value: 14460512, count: 6 },
  sold: { value: 0, count: 0 },
};

export const pipelineCounts = {
  companies: [
    { stage: "Outreach", count: 62 }, { stage: "Pitched", count: 9 }, { stage: "Valuation", count: 4 },
    { stage: "Listing Agreement", count: 3 }, { stage: "Prepping Listing", count: 11 },
  ],
  listings: [
    { stage: "Listed", count: 14 }, { stage: "LOI", count: 3 }, { stage: "Escrow", count: 2 },
    { stage: "Purchase Agreement", count: 1 }, { stage: "Sold", count: 0 }, { stage: "Withdrawn", count: 2 },
  ],
  inquiries: [
    { stage: "NDA Sent", count: 38 }, { stage: "NDA Signed", count: 21 }, { stage: "CIM Released", count: 17 },
    { stage: "Meeting", count: 8 }, { stage: "LOI", count: 3 }, { stage: "Under Contract", count: 2 }, { stage: "Sold", count: 0 },
  ],
};

export type Company = {
  id: string; name: string; stage: string; city: string; industry: string; leadSource: string; broker: string;
  contact: { name: string; email: string; phone: string; role: "Main Contact" | "Referrer" | "Seller" } | null;
  asking: number; revenue: number; cashFlow: number; ebitda: number; listingStage?: string; image?: string;
};

export const companies: Company[] = [
  { id: "big-blue-roofing", name: "Big Blue Roofing", stage: "Listed", city: "Detroit, MI", industry: "Roofing Contractors", leadSource: "Referral", broker: "George Wellmer", contact: { name: "Sam Silsbye", email: "sam@bigblueroofing.com", phone: "(313) 555-0142", role: "Main Contact" }, asking: 2600000, revenue: 3000000, cashFlow: 958000, ebitda: 900000, listingStage: "Listed" },
  { id: "petes-hvac", name: "Pete's HVAC", stage: "Outreach", city: "Louisville, KY", industry: "HVAC Businesses", leadSource: "", broker: "George Wellmer", contact: { name: "Ferne Pacorro", email: "ferne.pacorro.demo@tupelosmb.com", phone: "(986) 557-5864", role: "Seller" }, asking: 1850000, revenue: 2400000, cashFlow: 610000, ebitda: 580000 },
  { id: "johns-plumbing", name: "John's Plumbing", stage: "LOI", city: "Grand Rapids, MI", industry: "Plumbing & Sewer", leadSource: "BizBuySell", broker: "zac", contact: { name: "John Hier", email: "john@johnsplumbing.com", phone: "(616) 555-0199", role: "Main Contact" }, asking: 3200000, revenue: 2000000, cashFlow: 500000, ebitda: 470000, listingStage: "LOI" },
  { id: "clerissas-pest-control", name: "Clerissa's Pest Control", stage: "Escrow", city: "Lansing, MI", industry: "Pest Control", leadSource: "Referral", broker: "George Wellmer", contact: { name: "Clerissa Fox", email: "clerissa@pestco.com", phone: "(517) 555-0107", role: "Main Contact" }, asking: 1420000, revenue: 1100000, cashFlow: 390000, ebitda: 360000, listingStage: "Escrow" },
  { id: "freddys-coffee", name: "Freddy's Coffee Shops & Cafes", stage: "Listed", city: "Ann Arbor, MI", industry: "Food & Beverage", leadSource: "Cold Outreach", broker: "George Wellmer", contact: { name: "Freddy Kane", email: "freddy@freddyscoffee.com", phone: "(734) 555-0166", role: "Main Contact" }, asking: 780000, revenue: 1250000, cashFlow: 240000, ebitda: 210000, listingStage: "Listed" },
  { id: "petes-plumbing", name: "Pete's Plumbing", stage: "Purchase Agreement", city: "Toledo, OH", industry: "Plumbing & Sewer", leadSource: "Website", broker: "zac", contact: { name: "Pete Dunn", email: "pete@petesplumbing.com", phone: "(419) 555-0121", role: "Main Contact" }, asking: 3600000, revenue: 4200000, cashFlow: 780000, ebitda: 740000, listingStage: "Purchase Agreement" },
  { id: "jonis-dental", name: "Joni's Dental Practices", stage: "Listed", city: "Chicago, IL", industry: "Dental Practices", leadSource: "Referral", broker: "George Wellmer", contact: { name: "Joni Park", email: "joni@jonisdental.com", phone: "(312) 555-0188", role: "Main Contact" }, asking: 2250000, revenue: 1900000, cashFlow: 640000, ebitda: 600000, listingStage: "Listed" },
  { id: "leonas-greenhouses", name: "Leona's Greenhouses", stage: "Listed", city: "Kalamazoo, MI", industry: "Agriculture", leadSource: "BizBen", broker: "zac", contact: { name: "Leona Voss", email: "leona@greenhouses.com", phone: "(269) 555-0134", role: "Referrer" }, asking: 990000, revenue: 880000, cashFlow: 210000, ebitda: 190000, listingStage: "Listed" },
  { id: "kordulas-auto", name: "Kordula's Auto Repair & Service Shop", stage: "Listed", city: "Flint, MI", industry: "Auto Repair", leadSource: "Direct", broker: "George Wellmer", contact: { name: "Mark Kordula", email: "mark@kordulaauto.com", phone: "(810) 555-0103", role: "Main Contact" }, asking: 1150000, revenue: 1600000, cashFlow: 330000, ebitda: 300000, listingStage: "Listed" },
  { id: "cynthys-pet-grooming", name: "Cynthy's Pet Grooming", stage: "Pitched", city: "Madison, WI", industry: "Pet Services", leadSource: "Cold Outreach", broker: "George Wellmer", contact: { name: "Cynthy Lowe", email: "cynthy@petgroom.com", phone: "(608) 555-0172", role: "Main Contact" }, asking: 420000, revenue: 510000, cashFlow: 130000, ebitda: 115000 },
  { id: "michigan-roofing", name: "Michigan Roofing Company", stage: "Sold", city: "Troy, MI", industry: "Roofing Contractors", leadSource: "Referral", broker: "zac", contact: null, asking: 3000000, revenue: 3000000, cashFlow: 956000, ebitda: 900000, listingStage: "Sold" },
  { id: "polar-cooling", name: "Polar Cooling", stage: "Valuation", city: "Dayton, OH", industry: "HVAC Businesses", leadSource: "Website", broker: "George Wellmer", contact: { name: "Kyle Summers", email: "kyle@polarcooling.com", phone: "(937) 555-0145", role: "Main Contact" }, asking: 0, revenue: 1750000, cashFlow: 420000, ebitda: 390000 },
];

export type Contact = { id: string; name: string; email: string; phone: string; type: "Buyer" | "Seller" | "Referrer" | "Wealth Advisor" | "Accountant"; company: string; created: string };
export const contacts: Contact[] = [
  { id: "c1", name: "George Wellmer", email: "george@tupelosmb.com", phone: "(333) 222-4454", type: "Buyer", company: "", created: "Jan 11, 2025" },
  { id: "c2", name: "Evaleen Danyelle", email: "evaleen.da@gmail.com", phone: "(555) 301-7788", type: "Seller", company: "Polar Cooling", created: "Jan 12, 2025" },
  { id: "c3", name: "Frank Costanza", email: "f.costanza@gmail.com", phone: "(555) 301-8821", type: "Buyer", company: "", created: "Feb 2, 2025" },
  { id: "c4", name: "Danny Jones", email: "d.test12@tupelosmb.com", phone: "-", type: "Wealth Advisor", company: "", created: "Feb 20, 2025" },
  { id: "c5", name: "Rick James", email: "zac+1@tupelosmb.com", phone: "(515) 687-6325", type: "Buyer", company: "", created: "Mar 3, 2025" },
  { id: "c6", name: "William Helokoski", email: "zac@gmail.com", phone: "-", type: "Accountant", company: "", created: "Mar 9, 2025" },
  { id: "c7", name: "Zac Wellmer", email: "zac@tupelosmb.com", phone: "(248) 555-5842", type: "Buyer", company: "", created: "Apr 1, 2025" },
  { id: "c8", name: "John Hier", email: "gwellmer09@gmail.com", phone: "(616) 555-0199", type: "Buyer", company: "John's Plumbing", created: "Apr 18, 2025" },
  { id: "c9", name: "Paul James", email: "paulmj@gmail.com", phone: "(555) 440-2311", type: "Buyer", company: "", created: "May 2, 2025" },
  { id: "c10", name: "Ferne Pacorro", email: "ferne.pacorro.demo@tupelosmb.com", phone: "(986) 557-5864", type: "Seller", company: "Pete's HVAC", created: "Jun 6, 2025" },
  { id: "c11", name: "Marvin Gay", email: "aintnomountain@gmail.com", phone: "(555) 112-0099", type: "Buyer", company: "", created: "Nov 21, 2025" },
  { id: "c12", name: "Sam Silsbye", email: "sam@bigblueroofing.com", phone: "(313) 555-0142", type: "Seller", company: "Big Blue Roofing", created: "Jun 20, 2025" },
];

export type Inquiry = { id: string; contact: string; company: string; source: string; stage: string; ndaSigned: boolean; signedPdf?: boolean; date: string };
export const inquiries: Inquiry[] = [
  { id: "i1", contact: "Rick James", company: "Big Blue Roofing", source: "BizBuySell", stage: "CIM Released", ndaSigned: true, date: "Jan 16, 2026" },
  { id: "i2", contact: "John Hier", company: "Big Blue Roofing", source: "BizBuySell", stage: "NDA Signed", ndaSigned: true, date: "Oct 23, 2025" },
  { id: "i3", contact: "Zac Wellmer", company: "Big Blue Roofing", source: "Direct", stage: "NDA Sent", ndaSigned: false, date: "Oct 15, 2025" },
  { id: "i4", contact: "Frank Costanza", company: "John's Plumbing", source: "BusinessBroker.net", stage: "Meeting", ndaSigned: true, date: "Sep 30, 2025" },
  { id: "i5", contact: "Marvin Gay", company: "Pete's Plumbing", source: "DealStream", stage: "LOI", ndaSigned: true, date: "Sep 12, 2025" },
  { id: "i6", contact: "Paul James", company: "Clerissa's Pest Control", source: "BizBen", stage: "Under Contract", ndaSigned: true, date: "Aug 28, 2025" },
  { id: "i7", contact: "George Wellmer", company: "Freddy's Coffee Shops & Cafes", source: "BizBuySell", stage: "NDA Sent", ndaSigned: false, date: "Aug 2, 2025" },
];

export const unlockRequests = [
  { id: "u1", contact: "Rick James", email: "zac+1@tupelosmb.com", company: "Big Blue Roofing", files: "Listing Files - Business Profile", requested: "Feb 10, 2026 6:24 PM" },
];

export type Campaign = { id: string; name: string; type: "Single Listing" | "Multiple Listings" | "Basic Text" | "Sign NDA" | "Unlock Files" | "Inquiry No NDA"; by: string; created: string; completed: number; paused: number; replied: number; bounced: number };
export const marketingCampaigns: Campaign[] = [
  { id: "monthly-blast", name: "Monthly Blast", type: "Multiple Listings", by: "George Wellmer", created: "Jan 15", completed: 0, paused: 0, replied: 0, bounced: 0 },
  { id: "target-listing", name: "Target Listing", type: "Single Listing", by: "George Wellmer", created: "Jan 23", completed: 1, paused: 0, replied: 0, bounced: 1 },
  { id: "newsletter", name: "Newsletter", type: "Basic Text", by: "George Wellmer", created: "Dec 4", completed: 142, paused: 3, replied: 9, bounced: 4 },
  { id: "january-listings", name: "January's Listings", type: "Multiple Listings", by: "George Wellmer", created: "Jan 2", completed: 88, paused: 0, replied: 5, bounced: 2 },
  { id: "valuation", name: "Valuation", type: "Basic Text", by: "zac", created: "Nov 11", completed: 31, paused: 1, replied: 4, bounced: 0 },
  { id: "sellers", name: "Sellers", type: "Basic Text", by: "zac", created: "Oct 30", completed: 54, paused: 0, replied: 6, bounced: 1 },
];
export const automatedCampaigns: Campaign[] = [
  { id: "cim-campaign", name: "CIM Campaign", type: "Unlock Files", by: "-", created: "Feb 2, 2024", completed: 0, paused: 0, replied: 1, bounced: 0 },
  { id: "nda-campaign", name: "NDA Campaign", type: "Sign NDA", by: "-", created: "Nov 16, 2023", completed: 1, paused: 33, replied: 0, bounced: 13 },
  { id: "inquiry-no-nda", name: "Inquiry No NDA Campaign", type: "Inquiry No NDA", by: "-", created: "Jan 31, 2023", completed: 0, paused: 0, replied: 0, bounced: 0 },
];

export const sentEmails = [
  { contact: "George Wellmer", email: "george@tupelo...", sender: "zac", type: "Sign NDA", campaign: "NDA Campaign", company: "Big Blue Roofing", status: "Sent", step: "Step 2 of 3", at: "Feb 10, 6:24 PM" },
  { contact: "George Wellmer", email: "george@tupelo...", sender: "zac", type: "Sign NDA", campaign: "NDA Campaign", company: "Big Blue Roofing", status: "Sent", step: "Step 1 of 3", at: "Feb 9, 6:23 PM" },
  { contact: "Marvin Gay", email: "aintnomountain...", sender: "George Wellmer", type: "Single Listing", campaign: "Target Listing", company: "-", status: "Bounced", step: "Step 1 of 1", at: "Jan 23, 12:12 PM" },
  { contact: "Rick James", email: "zac+1@tupelos...", sender: "zac", type: "Sign NDA", campaign: "NDA Campaign", company: "Big Blue Roofing", status: "Sent", step: "Step 3 of 3", at: "Jan 19, 12:39 PM" },
  { contact: "Rick James", email: "zac+1@tupelos...", sender: "zac", type: "Sign NDA", campaign: "NDA Campaign", company: "Big Blue Roofing", status: "Sent", step: "Step 2 of 3", at: "Jan 17, 12:39 PM" },
  { contact: "Rick James", email: "zac+1@tupelos...", sender: "zac", type: "Sign NDA", campaign: "NDA Campaign", company: "Big Blue Roofing", status: "Sent", step: "Step 1 of 3", at: "Jan 16, 12:38 PM" },
  { contact: "Marvin Gay", email: "aintnomountain...", sender: "George Wellmer", type: "Basic Text", campaign: "Confidentiality ...", company: "-", status: "Sent", step: "Step 1 of 1", at: "Nov 21, 2025, 1:28 PM" },
  { contact: "Ferne Pacorro", email: "ferne.pacorro.d...", sender: "George Wellmer", type: "Basic Text", campaign: "Onboarding", company: "-", status: "Sent", step: "Step 1 of 1", at: "Nov 4, 2025, 9:47 AM" },
  { contact: "John Hier", email: "gwellmer09@g...", sender: "zac", type: "Unlock Files", campaign: "CIM Campaign", company: "Big Blue Roofing", status: "Sent", step: "Step 3 of 3", at: "Oct 27, 2025, 7:52 AM" },
  { contact: "John Hier", email: "gwellmer09@g...", sender: "zac", type: "Unlock Files", campaign: "CIM Campaign", company: "Big Blue Roofing", status: "Sent", step: "Step 2 of 3", at: "Oct 24, 2025, 7:52 AM" },
  { contact: "John Hier", email: "gwellmer09@g...", sender: "zac", type: "Unlock Files", campaign: "CIM Campaign", company: "Big Blue Roofing", status: "Sent", step: "Step 1 of 3", at: "Oct 23, 2025, 7:51 AM" },
  { contact: "Zac wellmer", email: "zac@tupelosm...", sender: "zac", type: "Unlock Files", campaign: "CIM Campaign", company: "Big Blue Roofing", status: "Sent", step: "Step 3 of 3", at: "Oct 19, 2025, 8:45 PM" },
];

export const forms = [
  { id: "contact-us", name: "Contact Us", type: "Contact", created: "Feb 11, 2025", status: "Public" },
  { id: "company-profile", name: "Company Profile Questionnaire", type: "Company Profile", created: "Jan 10, 2025", status: "Restricted" },
  { id: "nda-buyer-profile", name: "NDA Buyer Profile", type: "Buyer Profile", created: "Nov 28, 2024", status: "Public" },
];

export const esignTemplates = [
  { id: "t1", name: "Standard NDA", type: "Listing NDA", signers: "Buyer", created: "Nov 16, 2023", status: "Active" },
  { id: "t2", name: "Confidentiality Agreement", type: "Listing NDA", signers: "Buyer, Broker", created: "Mar 2, 2024", status: "Active" },
  { id: "t3", name: "List Agreement 101", type: "Listing Agreement", signers: "Seller, Broker", created: "Jun 8, 2024", status: "Draft" },
];

export const dataRoom = [
  { id: "f1", name: "Employees and Assets", type: "folder", items: 4, updated: "Mar 1, 2026" },
  { id: "f2", name: "Financials", type: "folder", items: 7, updated: "Mar 1, 2026" },
  { id: "f3", name: "Lease", type: "folder", items: 2, updated: "Feb 14, 2026" },
  { id: "f4", name: "Listing Files - CIM", type: "folder", items: 1, updated: "Mar 16, 2026" },
  { id: "f5", name: "Listing Agreement", type: "folder", items: 3, updated: "Jan 20, 2026" },
];

export const mergeFields = [
  { label: "Contact First Name", key: "firstName" }, { label: "Contact Full Name", key: "fullName" },
  { label: "Contact Email Address", key: "emailAddress" }, { label: "Listing Headline", key: "listingHeadline" },
  { label: "Listing Asking Price", key: "listingAskingPrice" },
];

export const marketplaces = ["BizBen", "BizBuySell", "BusinessBroker.net", "DealStream"];
