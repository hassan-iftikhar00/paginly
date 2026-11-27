// Content for the 5 sample PDFs of Brightside Dental, a made-up clinic.
// All names, numbers and plans are invented. The reserved .example domain is used on purpose.
// Deliberately NOT covered anywhere (good "I do not know" tests): implants, braces or aligners,
// veneers, dentures, parking, gum surgery.

export type Block =
  | { h: string }
  | { p: string }
  | { li: string[] }
  | { rows: [string, string][] };

export type SampleDoc = { file: string; title: string; blocks: Block[] };

export const clinic = {
  name: "Brightside Dental",
  address: "214 Linden Street, Suite 3, Fairview",
  phone: "(555) 010-0142",
  email: "hello@brightsidedental.example",
};

export const sampleDocs: SampleDoc[] = [
  {
    file: "brightside-faq.pdf",
    title: "Frequently Asked Questions",
    blocks: [
      { h: "Where is the clinic?" },
      {
        p: "Brightside Dental is at 214 Linden Street, Suite 3, Fairview. The entrance is on Linden Street on the ground floor, with a step-free ramp and a wheelchair accessible restroom.",
      },
      { h: "What are your opening hours?" },
      {
        p: "We are open Monday to Thursday from 8:00am to 5:30pm and on Friday from 8:00am to 2:00pm. On the first and third Saturday of each month we are open from 9:00am to 1:00pm. We are closed on Sundays.",
      },
      {
        p: "We are closed on New Year's Day, Memorial Day, Independence Day, Labor Day, Thanksgiving Day and the day after, Christmas Eve and Christmas Day.",
      },
      { h: "Are you accepting new patients?" },
      {
        p: "Yes. We welcome new adults and children. You can book by calling (555) 010-0142, emailing hello@brightsidedental.example or using the online booking form on our website, www.brightsidedental.example. See the New Patient Guide for what to bring.",
      },
      { h: "How often should I have a check-up?" },
      {
        p: "Most patients should have an exam and cleaning every six months. If you have gum disease or a high risk of cavities, Dr. Okafor may suggest a visit every three to four months.",
      },
      { h: "How long does a visit take?" },
      {
        p: "A routine exam and cleaning takes about 60 minutes. A first visit for a new patient takes about 75 minutes. Fillings take 30 to 60 minutes. Root canals take 60 to 90 minutes.",
      },
      { h: "Are dental X-rays safe?" },
      {
        p: "We use low-dose digital X-rays, which give off far less radiation than older film X-rays. We take bitewing X-rays once a year for most adults and full-mouth X-rays about every three to five years.",
      },
      { h: "When should my child first see a dentist?" },
      {
        p: "We recommend a first visit by your child's first birthday or when the first tooth appears. Children's visits are short and gentle. Parents may stay in the room.",
      },
      { h: "What if I have a dental emergency?" },
      {
        p: "Call (555) 010-0142 during opening hours and we will see you the same day whenever possible. Outside opening hours, call our after-hours emergency line on (555) 010-0199 and leave a message. A dentist returns urgent calls within one hour. For heavy bleeding that will not stop or swelling that makes it hard to breathe or swallow, go to the nearest hospital emergency room.",
      },
      { h: "I am nervous about the dentist. What can you do?" },
      {
        p: "Tell us when you book and we will plan a slower, gentler visit. We can also offer nitrous oxide (laughing gas) to help you relax. It wears off within minutes and you can drive yourself home afterwards.",
      },
      { h: "Which languages do you speak?" },
      { p: "Our team speaks English and Spanish." },
      { h: "Will I get appointment reminders?" },
      {
        p: "Yes. We send a text or email reminder 48 hours before your visit and a text again 2 hours before. Reply C to cancel or R to reschedule.",
      },
      { h: "How do you keep the clinic clean and safe?" },
      {
        p: "All reusable instruments are cleaned and sterilized in a hospital-grade autoclave after every patient. Gloves, masks, needles and cups are single use. Surfaces are disinfected between patients.",
      },
    ],
  },
  {
    file: "brightside-services.pdf",
    title: "Our Services",
    blocks: [
      {
        p: "Brightside Dental is a family practice led by Dr. Maya Okafor with associate dentist Dr. Daniel Reyes and lead hygienist Priya Nair. Here is what we offer.",
      },
      { h: "Preventive care" },
      {
        p: "Exams, professional cleanings, digital X-rays, fluoride treatments and sealants. Prevention is the best way to avoid fillings and root canals. Sealants are thin protective coatings placed on the chewing surfaces of back teeth, mostly for children and teenagers.",
      },
      { h: "Fillings" },
      {
        p: "We repair cavities with tooth-colored composite fillings that match your natural teeth. We do not use silver amalgam. Most fillings are done in a single visit with local anesthetic.",
      },
      { h: "Crowns" },
      {
        p: "A crown is a cap that covers a badly damaged tooth. Crowns are made of porcelain. Treatment takes two visits about two weeks apart. At the first visit we prepare the tooth and place a temporary crown. At the second visit we fit the permanent crown.",
      },
      { h: "Root canal treatment" },
      {
        p: "A root canal removes infected tissue from inside a tooth so you can keep it instead of having it pulled. We treat front teeth, premolars and molars. Dr. Okafor performs root canals. Modern anesthetic makes them no more uncomfortable than a filling. The final crown is priced separately.",
      },
      { h: "Tooth extractions" },
      {
        p: "We perform simple extractions of teeth that can be removed without surgery. For surgical removal of impacted wisdom teeth we refer you to a local oral surgeon and send your X-rays ahead.",
      },
      { h: "Teeth whitening" },
      {
        p: "In-office whitening takes about 60 minutes in one visit and lightens teeth by several shades. Take-home whitening trays are made to fit your teeth, with gel to use at home for 10 to 14 days. Whitening is not suitable during pregnancy and does not change the color of crowns or fillings.",
      },
      { h: "Children's dentistry" },
      {
        p: "Gentle exams, cleanings, fluoride, sealants and fillings for children. We explain every step in simple words and let children hold the mirror.",
      },
      { h: "Night guards" },
      {
        p: "If you grind or clench your teeth at night, we make a custom night guard from a digital scan of your teeth. It is ready in about two weeks.",
      },
      { h: "Nitrous oxide" },
      {
        p: "Nitrous oxide, also called laughing gas, is a mild sedation breathed through a small mask. It helps nervous patients relax and wears off within minutes.",
      },
      { h: "Emergency dental care" },
      {
        p: "Toothache, broken or knocked-out teeth, lost fillings and swelling. We reserve time each day for emergencies. Call (555) 010-0142, or (555) 010-0199 after hours.",
      },
    ],
  },
  {
    file: "brightside-pricing.pdf",
    title: "Fees and Pricing",
    blocks: [
      {
        p: "These are our standard fees for patients paying without insurance, in US dollars. If you have dental insurance, your cost may be lower. Final cost depends on your exam. We always give you a written estimate before treatment starts.",
      },
      { h: "Preventive care" },
      {
        rows: [
          ["Periodic exam", "$75"],
          ["Comprehensive new patient exam", "$95"],
          ["Adult cleaning (age 12 and over)", "$110"],
          ["Child cleaning (under 12)", "$80"],
          ["Bitewing X-rays", "$45"],
          ["Full-mouth X-rays", "$120"],
          ["Fluoride treatment", "$30"],
          ["Sealant, per tooth", "$40"],
        ],
      },
      { h: "Fillings and crowns" },
      {
        rows: [
          ["Composite filling, one surface", "$150"],
          ["Composite filling, two surfaces", "$210"],
          ["Composite filling, three or more surfaces", "$280"],
          ["Porcelain crown", "$1,150"],
        ],
      },
      { h: "Root canals" },
      {
        p: "Prices below do not include the crown that usually follows a root canal.",
      },
      {
        rows: [
          ["Root canal, front tooth", "$780"],
          ["Root canal, premolar", "$950"],
          ["Root canal, molar", "$1,150"],
        ],
      },
      { h: "Other treatment" },
      {
        rows: [
          ["Simple extraction", "$160"],
          ["In-office teeth whitening", "$350"],
          ["Take-home whitening trays", "$180"],
          ["Custom night guard", "$420"],
          ["Nitrous oxide, per visit", "$60"],
          ["Emergency exam", "$95"],
        ],
      },
      {
        p: "The emergency exam fee is credited toward any treatment done on the same day.",
      },
      { h: "New patient special" },
      {
        p: "New patients without insurance pay $149 for a comprehensive exam, full-mouth X-rays and a cleaning on the first visit. This offer is for one visit per new patient.",
      },
      { h: "Brightside Club membership" },
      {
        p: "Our in-house plan for patients without insurance costs $29 per month for adults or $19 per month for children. You can also pay $299 for a full year for an adult, which saves $49. Membership includes two exams, two cleanings and one set of bitewing X-rays per year, 15% off all other treatment, and a free emergency exam. There is no waiting period and no yearly maximum.",
      },
      { h: "Payment plans" },
      {
        p: "For treatment over $500 we offer monthly payment plans through a third-party lender, with 0% interest for 6 months, subject to approval. You can apply at the front desk and get a decision in a few minutes.",
      },
    ],
  },
  {
    file: "brightside-policies.pdf",
    title: "Clinic Policies",
    blocks: [
      { h: "Appointments and cancellations" },
      {
        p: "Please cancel or reschedule at least 24 hours before your appointment so we can offer the time to someone else. Cancellations with less than 24 hours notice are charged a $50 late cancellation fee. Missing an appointment without telling us is charged a $75 no-show fee. After three missed appointments we may ask for a deposit when you book.",
      },
      { h: "Arriving late" },
      {
        p: "If you arrive more than 15 minutes late, we may need to shorten your visit or reschedule it, so that we do not make the next patient wait.",
      },
      { h: "Payment" },
      {
        p: "Payment is due at the time of service. We accept Visa, Mastercard, Discover, cash and personal checks. We do not accept American Express. If you have insurance, we collect your estimated portion at the visit and bill your plan for the rest.",
      },
      { h: "Refunds" },
      {
        p: "If you are not satisfied with your treatment, tell us within 30 days and we will make it right. Refunds for unused prepaid treatment are given on request, minus any treatment already done.",
      },
      { h: "Treatment guarantee" },
      {
        p: "If a filling fails within 12 months for any reason other than injury, we replace it at no charge. Porcelain crowns are guaranteed for 5 years against defects in the crown itself. The guarantee needs regular check-ups every six months.",
      },
      { h: "Children and minors" },
      {
        p: "Patients under 16 must be accompanied by a parent or legal guardian. Patients aged 16 and 17 may come alone for cleanings and exams, but a parent must give written consent for other treatment.",
      },
      { h: "Privacy of your records" },
      {
        p: "Your records are confidential. We share them only with your written permission, with your insurance company for payment, or when the law requires it. You may ask for a copy of your records and X-rays. The first copy is free and is ready within 5 business days.",
      },
      { h: "Complaints and feedback" },
      {
        p: "If something went wrong, please tell our office manager, Tom Whitfield, at hello@brightsidedental.example or (555) 010-0142. We reply within 2 business days.",
      },
    ],
  },
  {
    file: "brightside-insurance-new-patients.pdf",
    title: "Insurance and New Patient Guide",
    blocks: [
      { h: "Insurance plans we accept" },
      {
        p: "We are in-network with Northwind Dental PPO, Evergreen Health Dental and Summit Mutual Dental. In-network means we have agreed fees with the insurer, so your out-of-pocket cost is lower.",
      },
      {
        p: "If your plan is not on this list, you can still visit us. We file the claim for you as an out-of-network provider, and your insurer pays you or us according to your plan. We do not currently accept state Medicaid dental plans.",
      },
      { h: "Checking your benefits" },
      {
        p: "Send us your plan name and member ID before your visit. We check your benefits and email you an estimate within 2 business days. An estimate is not a guarantee of payment, because your insurer makes the final decision.",
      },
      { h: "Booking your first visit" },
      {
        p: "Call (555) 010-0142, email hello@brightsidedental.example or book on our website. Online, you can fill in your new patient forms in advance, which saves about 10 minutes at the front desk.",
      },
      { h: "What to bring" },
      {
        li: [
          "A photo ID",
          "Your insurance card, if you have one",
          "A list of the medicines you take, and any allergies",
          "Recent dental X-rays from your previous dentist, if you have them",
        ],
      },
      { h: "What happens at the first visit" },
      {
        p: "Please arrive 15 minutes early if you have not filled in the forms online. The visit takes about 75 minutes. It includes a comprehensive exam with Dr. Okafor or Dr. Reyes, full-mouth X-rays and a cleaning if your gums are healthy. If you need deeper cleaning for gum disease, we will book that for another day. At the end we explain what we found, your options and the cost, and nothing is done without your agreement.",
      },
      { h: "No insurance?" },
      {
        p: "New patients without insurance pay a special price of $149 for the first visit. You can also join the Brightside Club membership. See the Fees and Pricing document for details.",
      },
    ],
  },
];
