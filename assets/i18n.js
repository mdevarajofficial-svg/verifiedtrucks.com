const STORAGE_KEY = "vt-lang";

const STRINGS = {
  en: {
    langLabel: "Language",
    langAria: "Language",
    pageNavAria: "Page",
    footerAria: "Footer",
    navHome: "Home",
    navBook: "Book truck",
    navRoutes: "Routes",
    navLogin: "Login",
    navProfile: "Profile",
    navApp: "Download",
    footerApp: "Load Market app",
    navBookOnline: "Book truck online",
    navTypes: "Truck types",
    footerTagline: "Verified Trucks — post a load and book a truck online in India.",
    footerServices: "Types of services we provide",
    svcPackers: "Packers and movers",
    svcHouse: "House shifting",
    svcWarehouse: "Warehouse",
    svcHubs: "Manufacturing hubs",
    svcRetail: "Retail outlets",
    svcCommercial: "Commercial outlets",
    svcInterstate: "Inter state transfer",
    lmTitle: "Load Market — one app for live loads",
    metaLine: "Post loads. Find trucks. One app.",
    benefitsAria: "App benefits",
    benefitOne: "One app instead of 100s of groups & channels",
    benefitLive: "Live loads",
    benefitFilters: "Size & location filters",
    officialBadge: "Official Android app",
    inAppLangs: "Works in English, Hindi, Kannada, Telugu, Tamil and Marathi.",
    pageLangHint: "Website language",
    iconAlt: "Load Market app icon",
    factsAria: "App facts",
    statTrial: "Android",
    statPass: "One app",
    statIndia: "Any location",
    statFilter: "Size filters",
    install: "Download app",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "The Android file is not on this page yet.",
    trial: "",
    safe: "Official Load Market app from Verified Trucks. Download only from this page.",
    who: "Who is this app for?",
    rolesAria: "Who the app is for",
    roleProKicker: "Goods to move",
    roleProTitle: "Companies & transporters",
    rolePro1: "Post from, to and truck size.",
    rolePro2: "See bids. Call or WhatsApp.",
    rolePro3: "Give the load to the truck you trust.",
    rolePro4: "",
    rolePro5: "",
    roleDriverKicker: "You have a truck",
    roleDriverTitle: "Drivers & owners",
    roleDriver1: "Find loads near you.",
    roleDriver2: "Pick size, open or closed body.",
    roleDriver3: "Bid, talk, start the trip.",
    roleDriver4: "",
    roleDriver5: "",
    oneLine: "One app instead of 100s of groups and channels.",
    supportTitle: "Help",
    priceDt: "",
    priceDd: "",
    payDt: "",
    payDd: "",
    safetyDt: "Help",
    safetyDd: "help@verifiedtrucks.com",
    langsDt: "App languages",
    langsDd: "English, Hindi, Kannada, Telugu, Tamil, Marathi",
    offeredDt: "Offered by",
    offeredDd: "Verified Trucks",
    sizeDt: "Size",
    sizeDd: "Android app from this website",
    contactDt: "Contact",
    howTitle: "Install on the phone",
    how1: "Tap <strong>Download app</strong>. The file goes to Downloads.",
    how2: "Open the file. If asked, allow install.",
    how3: "Open Load Market.",
    how4: "",
    helpHint: "Phone blocked it? Open <strong>Files → Downloads → Load-Market.apk</strong>. Help: <a href=\"mailto:help@verifiedtrucks.com\">help@verifiedtrucks.com</a>",
    blockTitle: "",
    blockChrome: "",
    blockUnknown: "",
    blockProtect: "",
    blockOem: "",
    blockFile: "",
    notVirus: "",
    heroTitle: "Move goods across India. Book a truck in minutes.",
    heroLead: "Factories, warehouses, shops and homes — post pickup, drop, size and weight. A representative sends the quote on your number. GST is collected and updated on the freight.",
    formHeading: "Book a truck",
    labelLoading: "Loading location",
    labelUnloading: "Unloading location",
    phCity: "City or area",
    labelSize: "Size (feet)",
    labelBody: "Open or container",
    bodySelect: "Select body type",
    bodyOpen: "Open",
    bodyContainer: "Container",
    labelModel: "Vehicle model",
    vehicleSelect: "Select a vehicle",
    labelTonnage: "Tonnage",
    labelPhone: "Contact number",
    phPhone: "10-digit mobile",
    bookNow: "Book now",
    posting: "Posting…",
    postedKicker: "Load posted",
    postedTitle: "Trip details",
    dtFrom: "From",
    dtTo: "To",
    dtDistance: "Distance",
    dtTime: "Travel time",
    dtSize: "Size",
    dtWeight: "Weight",
    preparingQuote: "Preparing Quote",
    preparingCopy: "Vehicle will be assigned shortly post Confirmation",
    bookedTitle: "Vehicle booked successfully",
    bookedCopy: "Your truck is confirmed. We will share vehicle details on your number.",
    fillAll: "Please fill in all details.",
    badPhone: "Please enter a valid 10-digit phone number.",
    postFail: "Could not post this load. Check Firestore rules.",
    bufferNote: "Includes 2 hr buffer at loading and at unloading.",
    whyKicker: "Goods · logistics · courier",
    whyTitle: "What customers use this site for",
    whyIntro: "Post one trip for goods transport, logistics or courier. We match a truck, share GST-ready freight, live tracking and 24/7 support. Want a competitive or economical rate? Talk to the representative after you post.",
    why1t: "Tell us the trip",
    why1p: "Pickup, drop, feet, open or container, model, tonnage, and your mobile. The form does not change — fill what you already use.",
    why2t: "See the route, then the truck",
    why2p: "Trucks scroll while you enter pickup and drop. The map appears after distance and time, then the matching vehicle when you type size.",
    why3t: "GST, tracking and support",
    why3p: "GST is collected and updated on the freight. You get real-time shipment tracking, 24/7 customer support and priority handling of goods.",
    why4t: "Paperwork stays with the trip",
    why4p: "Bilty, POD, invoice, GST and e-way bill stay between you and the running vehicle, as Indian road freight usually requires.",
    ctaPost: "Post a load",
    ctaCities: "Cities we operate",
  },
  hi: {
    langLabel: "भाषा",
    langAria: "भाषा",
    pageNavAria: "पेज",
    footerAria: "फुटर",
    navHome: "होम",
    navBook: "ट्रक बुक करें",
    navRoutes: "रूट",
    navLogin: "लॉगिन",
    navProfile: "प्रोफ़ाइल",
    navApp: "डाउनलोड",
    footerApp: "लोड मार्केट ऐप",
    navBookOnline: "ऑनलाइन ट्रक बुक करें",
    navTypes: "ट्रक टाइप",
    footerTagline: "Verified Trucks — भारत में लोड पोस्ट करें और ट्रक बुक करें।",
    footerServices: "हम जो सेवाएँ देते हैं",
    svcPackers: "पैकर्स एंड मूवर्स",
    svcHouse: "घर शिफ्टिंग",
    svcWarehouse: "गोदाम",
    svcHubs: "मैन्युफैक्चरिंग हब",
    svcRetail: "रिटेल दुकानें",
    svcCommercial: "कमर्शियल आउटलेट",
    svcInterstate: "अंतरराज्य ट्रांसफर",
    lmTitle: "Load Market — लाइव लोड के लिए एक ऐप",
    metaLine: "लोड डालें। ट्रक ढूँढें। एक ऐप।",
    benefitsAria: "ऐप के फायदे",
    benefitOne: "100s ग्रुप और चैनल की जगह एक ऐप",
    benefitLive: "लाइव लोड",
    benefitFilters: "साइज़ और जगह फ़िल्टर",
    officialBadge: "आधिकारिक Android ऐप",
    inAppLangs: "अंग्रेज़ी, हिन्दी, कन्नड़, तेलुगु, तमिल और मराठी में चलता है।",
    pageLangHint: "वेबसाइट की भाषा",
    iconAlt: "Load Market ऐप आइकन",
    factsAria: "ऐप की जानकारी",
    statTrial: "Android",
    statPass: "एक ऐप",
    statIndia: "कोई भी जगह",
    statFilter: "साइज़ फ़िल्टर",
    install: "ऐप डाउनलोड करें",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "Android फ़ाइल अभी इस पेज पर नहीं है।",
    trial: "",
    safe: "Verified Trucks का आधिकारिक Load Market ऐप। सिर्फ इसी पेज से डाउनलोड करें।",
    who: "यह ऐप किसके लिए है?",
    rolesAria: "ऐप किसके लिए है",
    roleProKicker: "माल ढोना है",
    roleProTitle: "कंपनी और ट्रांसपोर्टर",
    rolePro1: "कहाँ से, कहाँ तक, ट्रक साइज़ लिखें।",
    rolePro2: "बिड देखें। कॉल या WhatsApp करें।",
    rolePro3: "जिस ट्रक पर भरोसा हो, उसे लोड दें।",
    rolePro4: "",
    rolePro5: "",
    roleDriverKicker: "ट्रक है",
    roleDriverTitle: "ड्राइवर और मालिक",
    roleDriver1: "अपने पास के लोड देखें।",
    roleDriver2: "साइज़, ओपन या क्लोज़्ड बॉडी चुनें।",
    roleDriver3: "बिड करें, बात करें, ट्रिप शुरू करें।",
    roleDriver4: "",
    roleDriver5: "",
    oneLine: "100s ग्रुप और चैनल की जगह एक ऐप।",
    supportTitle: "मदद",
    priceDt: "",
    priceDd: "",
    payDt: "",
    payDd: "",
    safetyDt: "मदद",
    safetyDd: "help@verifiedtrucks.com",
    langsDt: "ऐप की भाषाएँ",
    langsDd: "अंग्रेज़ी, हिन्दी, कन्नड़, तेलुगु, तमिल, मराठी",
    offeredDt: "द्वारा",
    offeredDd: "Verified Trucks",
    sizeDt: "साइज़",
    sizeDd: "इस वेबसाइट से Android ऐप",
    contactDt: "संपर्क",
    howTitle: "फोन पर इंस्टॉल",
    how1: "<strong>ऐप डाउनलोड करें</strong> दबाएँ। फ़ाइल Downloads में जाएगी।",
    how2: "फ़ाइल खोलें। पूछे तो इंस्टॉल की अनुमति दें।",
    how3: "Load Market खोलें।",
    how4: "",
    helpHint: "फोन ने रोक दिया? <strong>Files → Downloads → Load-Market.apk</strong> खोलें। मदद: <a href=\"mailto:help@verifiedtrucks.com\">help@verifiedtrucks.com</a>",
    blockTitle: "",
    blockChrome: "",
    blockUnknown: "",
    blockProtect: "",
    blockOem: "",
    blockFile: "",
    notVirus: "",
    heroTitle: "भारत का #1 सबसे तेज़ वाहन प्लेसमेंट प्लेटफ़ॉर्म",
    heroLead: "लोड पोस्ट करें। ट्रक पाएँ। पिकअप, ड्रॉप, साइज़ और वज़न बताएँ — कोटेशन आपके नंबर पर आएगा।",
    formHeading: "ट्रक बुक करें",
    labelLoading: "लोडिंग जगह",
    labelUnloading: "अनलोडिंग जगह",
    phCity: "शहर या इलाका",
    labelSize: "साइज़ (फीट)",
    labelBody: "ओपन या कंटेनर",
    bodySelect: "बॉडी टाइप चुनें",
    bodyOpen: "ओपन",
    bodyContainer: "कंटेनर",
    labelModel: "वाहन मॉडल",
    vehicleSelect: "वाहन चुनें",
    labelTonnage: "टनेज",
    labelPhone: "मोबाइल नंबर",
    phPhone: "10 अंकों का मोबाइल",
    bookNow: "अब बुक करें",
    posting: "पोस्ट हो रहा है…",
    postedKicker: "लोड पोस्ट हो गया",
    postedTitle: "ट्रिप की जानकारी",
    dtFrom: "से",
    dtTo: "तक",
    dtDistance: "दूरी",
    dtTime: "सफर का समय",
    dtSize: "साइज़",
    dtWeight: "वज़न",
    preparingQuote: "कोटेशन तैयार हो रहा है",
    preparingCopy: "कन्फर्मेशन के बाद जल्द वाहन असाइन्ड होगा",
    bookedTitle: "वाहन बुक हो गया",
    bookedCopy: "आपका ट्रक कन्फर्म है। वाहन की जानकारी आपके नंबर पर भेजेंगे।",
    fillAll: "कृपया सारी जानकारी भरें।",
    badPhone: "कृपया सही 10 अंकों का मोबाइल नंबर लिखें।",
    postFail: "लोड पोस्ट नहीं हो सका।",
    bufferNote: "लोडिंग और अनलोडिंग पर 2 घंटे का बफर शामिल है।",
    whyKicker: "लोड पार्टी के लिए",
    whyTitle: "ट्रक बुक करने का आसान तरीका",
    whyIntro: "यह साइट उन लोगों के लिए है जिन्हें माल ढोना है। ट्रिप एक बार पोस्ट करें। वाहन मैच और कोटेशन की कॉल हम करते हैं।",
    why1t: "ट्रिप बताएँ",
    why1p: "पिकअप, ड्रॉप, फीट, ओपन या कंटेनर, मॉडल, टनेज और मोबाइल। फॉर्म वैसा ही है — वही भरें जो आप पहले से लिखते हैं।",
    why2t: "पहले रूट, फिर ट्रक",
    why2p: "पिकअप-ड्रॉप भरते समय ट्रक स्क्रॉल होते हैं। दूरी और समय के बाद मैप, साइज़ लिखने पर मैचिंग वाहन।",
    why3t: "कोटेशन आपके नंबर पर",
    why3p: "सबमिट के बाद हम लोड पर काम करते हैं। कोटेशन और वाहन की जानकारी आपके कॉन्टैक्ट पर आती है।",
    why4t: "कागज़ ट्रिप के साथ रहते हैं",
    why4p: "बिल्टी, POD, इनवॉइस और ई-वे बिल आपके और चलते वाहन के बीच रहते हैं, जैसा भारतीय रोड फ्रेट में होता है।",
    ctaPost: "लोड पोस्ट करें",
    ctaCities: "जिन शहरों में हम चलते हैं",
  },
  kn: {
    langLabel: "ಭಾಷೆ",
    langAria: "ಭಾಷೆ",
    pageNavAria: "ಪುಟ",
    footerAria: "ಫುಟರ್",
    navHome: "ಮುಖಪುಟ",
    navBook: "ಟ್ರಕ್ ಬುಕ್",
    navRoutes: "ಮಾರ್ಗಗಳು",
    navLogin: "ಲಾಗಿನ್",
    navProfile: "ಪ್ರೊಫೈಲ್",
    navApp: "ಡೌನ್‌ಲೋಡ್",
    footerApp: "ಲೋಡ್ ಮಾರ್ಕೆಟ್ ಆಪ್",
    navBookOnline: "ಆನ್‌ಲೈನ್ ಟ್ರಕ್ ಬುಕ್",
    navTypes: "ಟ್ರಕ್ ವಿಧ",
    footerTagline: "Verified Trucks — ಭಾರತದಲ್ಲಿ ಲೋಡ್ ಹಾಕಿ, ಟ್ರಕ್ ಬುಕ್ ಮಾಡಿ.",
    footerServices: "ನಾವು ನೀಡುವ ಸೇವೆಗಳು",
    svcPackers: "ಪ್ಯಾಕರ್ಸ್ ಅಂಡ್ ಮೂವರ್ಸ್",
    svcHouse: "ಮನೆ ಶಿಫ್ಟಿಂಗ್",
    svcWarehouse: "ಗೋದಾಮು",
    svcHubs: "ಮ್ಯಾನುಫ್ಯಾಕ್ಚರಿಂಗ್ ಹಬ್",
    svcRetail: "ರಿಟೇಲ್ ಅಂಗಡಿ",
    svcCommercial: "ಕಮರ್ಷಿಯಲ್ ಔಟ್ಲೆಟ್",
    svcInterstate: "ಅಂತರರಾಜ್ಯ ವರ್ಗಾವಣೆ",
    lmTitle: "Load Market — ಲೈವ್ ಲೋಡ್‌ಗೆ ಒಂದು ಆಪ್",
    metaLine: "ಲೋಡ್ ಹಾಕಿ. ಟ್ರಕ್ ಹುಡುಕಿ. ಒಂದು ಆಪ್.",
    benefitsAria: "ಆಪ್ ಲಾಭಗಳು",
    benefitOne: "100s ಗ್ರೂಪ್ ಮತ್ತು ಚಾನೆಲ್ ಬದಲು ಒಂದು ಆಪ್",
    benefitLive: "ಲೈವ್ ಲೋಡ್",
    benefitFilters: "ಸೈಜ್ ಮತ್ತು ಸ್ಥಳ ಫಿಲ್ಟರ್",
    officialBadge: "ಅಧಿಕೃತ Android ಆಪ್",
    inAppLangs: "ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ, ಕನ್ನಡ, ತೆಲುಗು, ತಮಿಳು ಮತ್ತು ಮರಾಠಿಯಲ್ಲಿ ಚಾಲನೆ.",
    pageLangHint: "ವೆಬ್‌ಸೈಟ್ ಭಾಷೆ",
    iconAlt: "Load Market ಆಪ್ ಐಕಾನ್",
    factsAria: "ಆಪ್ ಮಾಹಿತಿ",
    statTrial: "Android",
    statPass: "ಒಂದು ಆಪ್",
    statIndia: "ಯಾವುದೇ ಸ್ಥಳ",
    statFilter: "ಸೈಜ್ ಫಿಲ್ಟರ್",
    install: "ಆಪ್ ಡೌನ್‌ಲೋಡ್",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "Android ಫೈಲ್ ಇನ್ನೂ ಈ ಪುಟದಲ್ಲಿ ಇಲ್ಲ.",
    trial: "",
    safe: "Verified Trucks ಅಧಿಕೃತ Load Market ಆಪ್. ಈ ಪುಟದಿಂದ ಮಾತ್ರ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.",
    who: "ಈ ಆಪ್ ಯಾರಿಗೆ?",
    rolesAria: "ಆಪ್ ಯಾರಿಗೆ",
    roleProKicker: "ಸರಕು ಸಾಗಿಸಬೇಕು",
    roleProTitle: "ಕಂಪನಿ ಮತ್ತು ಟ್ರಾನ್ಸ್‌ಪೋರ್ಟರ್",
    rolePro1: "ಎಲ್ಲಿಂದ, ಎಲ್ಲಿಗೆ, ಟ್ರಕ್ ಸೈಜ್ ಹಾಕಿ.",
    rolePro2: "ಬಿಡ್ ನೋಡಿ. ಕರೆ ಅಥವಾ WhatsApp.",
    rolePro3: "ನಂಬುವ ಟ್ರಕ್‌ಗೆ ಲೋಡ್ ಕೊಡಿ.",
    rolePro4: "",
    rolePro5: "",
    roleDriverKicker: "ನಿಮ್ಮ ಬಳಿ ಟ್ರಕ್ ಇದೆ",
    roleDriverTitle: "ಡ್ರೈವರ್ ಮತ್ತು ಮಾಲೀಕರು",
    roleDriver1: "ಹತ್ತಿರದ ಲೋಡ್ ನೋಡಿ.",
    roleDriver2: "ಸೈಜ್, ಓಪನ್ ಅಥವಾ ಕ್ಲೋಸ್ಡ್ ಬಾಡಿ ಆಯ್ಕೆ.",
    roleDriver3: "ಬಿಡ್ ಹಾಕಿ, ಮಾತನಾಡಿ, ಟ್ರಿಪ್ ಶುರು.",
    roleDriver4: "",
    roleDriver5: "",
    oneLine: "100s ಗ್ರೂಪ್ ಮತ್ತು ಚಾನೆಲ್ ಬದಲು ಒಂದು ಆಪ್.",
    supportTitle: "ಸಹಾಯ",
    priceDt: "",
    priceDd: "",
    payDt: "",
    payDd: "",
    safetyDt: "ಸಹಾಯ",
    safetyDd: "help@verifiedtrucks.com",
    langsDt: "ಆಪ್ ಭಾಷೆಗಳು",
    langsDd: "ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ, ಕನ್ನಡ, ತೆಲುಗು, ತಮಿಳು, ಮರಾಠಿ",
    offeredDt: "ನೀಡುವವರು",
    offeredDd: "Verified Trucks",
    sizeDt: "ಗಾತ್ರ",
    sizeDd: "ಈ ವೆಬ್‌ಸೈಟ್‌ನ Android ಆಪ್",
    contactDt: "ಸಂಪರ್ಕ",
    howTitle: "ಫೋನ್‌ನಲ್ಲಿ ಇನ್‌ಸ್ಟಾಲ್",
    how1: "<strong>ಆಪ್ ಡೌನ್‌ಲೋಡ್</strong> ಒತ್ತಿ. ಫೈಲ್ Downloads ಗೆ ಹೋಗುತ್ತದೆ.",
    how2: "ಫೈಲ್ ತೆರೆಯಿರಿ. ಕೇಳಿದರೆ ಇನ್‌ಸ್ಟಾಲ್ ಅನುಮತಿ ಕೊಡಿ.",
    how3: "Load Market ತೆರೆಯಿರಿ.",
    how4: "",
    helpHint: "ಫೋನ್ ನಿಲ್ಲಿಸಿತೇ? <strong>Files → Downloads → Load-Market.apk</strong> ತೆರೆಯಿರಿ. ಸಹಾಯ: <a href=\"mailto:help@verifiedtrucks.com\">help@verifiedtrucks.com</a>",
    blockTitle: "",
    blockChrome: "",
    blockUnknown: "",
    blockProtect: "",
    blockOem: "",
    blockFile: "",
    notVirus: "",
    heroTitle: "ಭಾರತದ #1 ವೇಗದ ವಾಹನ ಪ್ಲೇಸ್‌ಮೆಂಟ್ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್",
    heroLead: "ಲೋಡ್ ಹಾಕಿ. ಟ್ರಕ್ ಪಡೆಯಿರಿ. ಪಿಕಪ್, ಡ್ರಾಪ್, ಸೈಜ್, ತೂಕ ಹೇಳಿ — ಕೋಟ್ ನಿಮ್ಮ ನಂಬರ್‌ಗೆ ಬರುತ್ತದೆ.",
    formHeading: "ಟ್ರಕ್ ಬುಕ್ ಮಾಡಿ",
    labelLoading: "ಲೋಡಿಂಗ್ ಸ್ಥಳ",
    labelUnloading: "ಅನ್‌ಲೋಡಿಂಗ್ ಸ್ಥಳ",
    phCity: "ನಗರ ಅಥವಾ ಪ್ರದೇಶ",
    labelSize: "ಸೈಜ್ (ಅಡಿ)",
    labelBody: "ಓಪನ್ ಅಥವಾ ಕಂಟೇನರ್",
    bodySelect: "ಬಾಡಿ ಟೈಪ್ ಆಯ್ಕೆ",
    bodyOpen: "ಓಪನ್",
    bodyContainer: "ಕಂಟೇನರ್",
    labelModel: "ವಾಹನ ಮಾದರಿ",
    vehicleSelect: "ವಾಹನ ಆಯ್ಕೆ ಮಾಡಿ",
    labelTonnage: "ಟನೇಜ್",
    labelPhone: "ಮೊಬೈಲ್ ನಂಬರ್",
    phPhone: "10 ಅಂಕಿಯ ಮೊಬೈಲ್",
    bookNow: "ಈಗ ಬುಕ್ ಮಾಡಿ",
    posting: "ಪೋಸ್ಟ್ ಆಗುತ್ತಿದೆ…",
    postedKicker: "ಲೋಡ್ ಪೋಸ್ಟ್ ಆಯಿತು",
    postedTitle: "ಟ್ರಿಪ್ ವಿವರ",
    dtFrom: "ಇಂದ",
    dtTo: "ಗೆ",
    dtDistance: "ದೂರ",
    dtTime: "ಪ್ರಯಾಣ ಸಮಯ",
    dtSize: "ಸೈಜ್",
    dtWeight: "ತೂಕ",
    preparingQuote: "ಕೋಟ್ ತಯಾರಾಗುತ್ತಿದೆ",
    preparingCopy: "ದೃಢೀಕರಣದ ನಂತರ ಶೀಘ್ರದಲ್ಲಿ ವಾಹನ ನಿಯೋಜನೆ",
    bookedTitle: "ವಾಹನ ಬುಕ್ ಆಯಿತು",
    bookedCopy: "ನಿಮ್ಮ ಟ್ರಕ್ ಖಚಿತ. ವಾಹನ ವಿವರ ನಿಮ್ಮ ನಂಬರ್‌ಗೆ ಕಳುಹಿಸುತ್ತೇವೆ.",
    fillAll: "ದಯವಿಟ್ಟು ಎಲ್ಲಾ ವಿವರ ತುಂಬಿ.",
    badPhone: "ಸರಿಯಾದ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ನಂಬರ್ ನಮೂದಿಸಿ.",
    postFail: "ಲೋಡ್ ಪೋಸ್ಟ್ ಆಗಲಿಲ್ಲ.",
    bufferNote: "ಲೋಡಿಂಗ್ ಮತ್ತು ಅನ್‌ಲೋಡಿಂಗ್‌ನಲ್ಲಿ 2 ಗಂಟೆ ಬಫರ್ ಸೇರಿದೆ.",
    whyKicker: "ಲೋಡ್ ಪಾರ್ಟಿಗೆ",
    whyTitle: "ಟ್ರಕ್ ಬುಕ್ ಮಾಡುವ ಸರಳ ದಾರಿ",
    whyIntro: "ಸರಕು ಸಾಗಿಸುವವರಿಗೆ ಈ ಸೈಟ್. ಟ್ರಿಪ್ ಒಮ್ಮೆ ಹಾಕಿ. ವಾಹನ ಹೊಂದಾಣಿಕೆ ಮತ್ತು ಕೋಟ್ ಕರೆ ನಾವು ನೋಡಿಕೊಳ್ಳುತ್ತೇವೆ.",
    why1t: "ಟ್ರಿಪ್ ಹೇಳಿ",
    why1p: "ಪಿಕಪ್, ಡ್ರಾಪ್, ಅಡಿ, ಓಪನ್ ಅಥವಾ ಕಂಟೇನರ್, ಮಾದರಿ, ಟನೇಜ್, ಮೊಬೈಲ್. ಫಾರ್ಮ್ ಬದಲಾಗುವುದಿಲ್ಲ — ನೀವು ಬಳಸುವುದನ್ನೇ ತುಂಬಿ.",
    why2t: "ಮೊದಲು ಮಾರ್ಗ, ನಂತರ ಟ್ರಕ್",
    why2p: "ಪಿಕಪ್-ಡ್ರಾಪ್ ಬರೆಯುವಾಗ ಟ್ರಕ್ ಸ್ಕ್ರಾಲ್. ದೂರ-ಸಮಯದ ನಂತರ ನಕ್ಷೆ, ಸೈಜ್ ಬರೆದಾಗ ಹೊಂದುವ ವಾಹನ.",
    why3t: "ಕೋಟ್ ನಿಮ್ಮ ನಂಬರ್‌ಗೆ",
    why3p: "ಸಬ್ಮಿಟ್ ನಂತರ ನಾವು ಲೋಡ್ ನೋಡುತ್ತೇವೆ. ಕೋಟ್ ಮತ್ತು ವಾಹನ ವಿವರ ನಿಮ್ಮ ಸಂಪರ್ಕಕ್ಕೆ ಬರುತ್ತದೆ.",
    why4t: "ಕಾಗದಪತ್ರ ಟ್ರಿಪ್‌ನೊಂದಿಗೆ",
    why4p: "ಬಿಲ್ಟಿ, POD, ಇನ್‌ವಾಯ್ಸ್, ಈ-ವೇ ಬಿಲ್ ನೀವು ಮತ್ತು ಓಡುವ ವಾಹನದ ನಡುವೆ ಇರುತ್ತದೆ.",
    ctaPost: "ಲೋಡ್ ಹಾಕಿ",
    ctaCities: "ನಾವು ಕೆಲಸ ಮಾಡುವ ನಗರಗಳು",
  },
  te: {
    langLabel: "భాష",
    langAria: "భాష",
    pageNavAria: "పేజీ",
    footerAria: "ఫుటర్",
    navHome: "హోమ్",
    navBook: "ట్రక్ బుక్",
    navRoutes: "రూట్లు",
    navLogin: "లాగిన్",
    navProfile: "ప్రొఫైల్",
    navApp: "డౌన్‌లోడ్",
    footerApp: "లోడ్ మార్కెట్ యాప్",
    navBookOnline: "ఆన్‌లైన్ ట్రక్ బుక్",
    navTypes: "ట్రక్ రకాలు",
    footerTagline: "Verified Trucks — భారత్‌లో లోడ్ పోస్ట్ చేసి ట్రక్ బుక్ చేయండి.",
    footerServices: "మేము ఇచ్చే సర్వీసులు",
    svcPackers: "ప్యాకర్స్ అండ్ మూవర్స్",
    svcHouse: "ఇల్లు షిఫ్టింగ్",
    svcWarehouse: "గోదాము",
    svcHubs: "మ్యానుఫ్యాక్చరింగ్ హబ్",
    svcRetail: "రిటైల్ షాపులు",
    svcCommercial: "కమర్షియల్ అవుట్‌లెట్",
    svcInterstate: "అంతర్రాష్ట్ర బదిలీ",
    lmTitle: "Load Market — లైవ్ లోడ్ల కోసం ఒకే యాప్",
    metaLine: "లోడ్ పెట్టండి. ట్రక్ కనుగొనండి. ఒకే యాప్.",
    benefitsAria: "యాప్ ప్రయోజనాలు",
    benefitOne: "100s గ్రూపులు, ఛానెల్స్ బదులు ఒకే యాప్",
    benefitLive: "లైవ్ లోడ్లు",
    benefitFilters: "సైజు, ప్రాంతం ఫిల్టర్లు",
    officialBadge: "అధికారిక Android యాప్",
    inAppLangs: "ఇంగ్లీష్, హిందీ, కన్నడ, తెలుగు, తమిళం, మరాఠీలో పనిచేస్తుంది.",
    pageLangHint: "వెబ్‌సైట్ భాష",
    iconAlt: "Load Market యాప్ ఐకాన్",
    factsAria: "యాప్ వివరాలు",
    statTrial: "Android",
    statPass: "ఒకే యాప్",
    statIndia: "ఏ ప్రాంతమైనా",
    statFilter: "సైజు ఫిల్టర్లు",
    install: "యాప్ డౌన్‌లోడ్",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "Android ఫైల్ ఇంకా ఈ పేజీలో లేదు.",
    trial: "",
    safe: "Verified Trucks అధికారిక Load Market యాప్. ఈ పేజీ నుంచే డౌన్‌లోడ్ చేయండి.",
    who: "ఈ యాప్ ఎవరికి?",
    rolesAria: "యాప్ ఎవరికి",
    roleProKicker: "సరుకు తరలించాలి",
    roleProTitle: "కంపెనీలు & ట్రాన్స్‌పోర్టర్లు",
    rolePro1: "నుంచి, వరకు, ట్రక్ సైజు రాయండి.",
    rolePro2: "బిడ్లు చూడండి. కాల్ లేదా WhatsApp.",
    rolePro3: "నమ్మిన ట్రక్‌కు లోడ్ ఇవ్వండి.",
    rolePro4: "",
    rolePro5: "",
    roleDriverKicker: "మీ దగ్గర ట్రక్ ఉంది",
    roleDriverTitle: "డ్రైవర్లు & యజమానులు",
    roleDriver1: "దగ్గరలోని లోడ్లు చూడండి.",
    roleDriver2: "సైజు, ఓపెన్ లేదా క్లోజ్డ్ బాడీ ఎంచుకోండి.",
    roleDriver3: "బిడ్ వేసి, మాట్లాడి, ట్రిప్ మొదలుపెట్టండి.",
    roleDriver4: "",
    roleDriver5: "",
    oneLine: "100s గ్రూపులు, ఛానెల్స్ బదులు ఒకే యాప్.",
    supportTitle: "సహాయం",
    priceDt: "",
    priceDd: "",
    payDt: "",
    payDd: "",
    safetyDt: "సహాయం",
    safetyDd: "help@verifiedtrucks.com",
    langsDt: "యాప్ భాషలు",
    langsDd: "ఇంగ్లీష్, హిందీ, కన్నడ, తెలుగు, తమిళం, మరాఠీ",
    offeredDt: "అందించేది",
    offeredDd: "Verified Trucks",
    sizeDt: "సైజు",
    sizeDd: "ఈ వెబ్‌సైట్ Android యాప్",
    contactDt: "సంప్రదింపు",
    howTitle: "ఫోన్‌లో ఇన్‌స్టాల్",
    how1: "<strong>యాప్ డౌన్‌లోడ్</strong> నొక్కండి. ఫైల్ Downloads కు వెళ్తుంది.",
    how2: "ఫైల్ తెరవండి. అడిగితే ఇన్‌స్టాల్ అనుమతి ఇవ్వండి.",
    how3: "Load Market తెరవండి.",
    how4: "",
    helpHint: "ఫోన్ ఆపిందా? <strong>Files → Downloads → Load-Market.apk</strong> తెరవండి. సహాయం: <a href=\"mailto:help@verifiedtrucks.com\">help@verifiedtrucks.com</a>",
    blockTitle: "",
    blockChrome: "",
    blockUnknown: "",
    blockProtect: "",
    blockOem: "",
    blockFile: "",
    notVirus: "",
    heroTitle: "భారత్ #1 వేగవంతమైన వాహన ప్లేస్‌మెంట్ ప్లాట్‌ఫామ్",
    heroLead: "లోడ్ పోస్ట్ చేయండి. ట్రక్ పొందండి. పికప్, డ్రాప్, సైజు, బరువు చెప్పండి — కోట్ మీ నంబర్‌కు వస్తుంది.",
    formHeading: "ట్రక్ బుక్ చేయండి",
    labelLoading: "లోడింగ్ స్థలం",
    labelUnloading: "అన్‌లోడింగ్ స్థలం",
    phCity: "నగరం లేదా ఏరియా",
    labelSize: "సైజు (అడుగులు)",
    labelBody: "ఓపెన్ లేదా కంటైనర్",
    bodySelect: "బాడీ టైప్ ఎంచుకోండి",
    bodyOpen: "ఓపెన్",
    bodyContainer: "కంటైనర్",
    labelModel: "వాహన మోడల్",
    vehicleSelect: "వాహనం ఎంచుకోండి",
    labelTonnage: "టన్నేజ్",
    labelPhone: "మొబైల్ నంబర్",
    phPhone: "10 అంకెల మొబైల్",
    bookNow: "ఇప్పుడు బుక్ చేయండి",
    posting: "పోస్ట్ అవుతోంది…",
    postedKicker: "లోడ్ పోస్ట్ అయింది",
    postedTitle: "ట్రిప్ వివరాలు",
    dtFrom: "నుంచి",
    dtTo: "వరకు",
    dtDistance: "దూరం",
    dtTime: "ప్రయాణ సమయం",
    dtSize: "సైజు",
    dtWeight: "బరువు",
    preparingQuote: "కోట్ తయారవుతోంది",
    preparingCopy: "నిర్ధారణ తర్వాత త్వరలో వాహనం కేటాయిస్తాం",
    bookedTitle: "వాహనం బుక్ అయింది",
    bookedCopy: "మీ ట్రక్ కన్ఫర్మ్. వాహన వివరాలు మీ నంబర్‌కు పంపుతాం.",
    fillAll: "దయచేసి అన్ని వివరాలు నింపండి.",
    badPhone: "సరైన 10 అంకెల మొబైల్ నంబర్ ఇవ్వండి.",
    postFail: "లోడ్ పోస్ట్ కాలేదు.",
    bufferNote: "లోడింగ్ మరియు అన్‌లోడింగ్ వద్ద 2 గంటల బఫర్ ఉంది.",
    whyKicker: "లోడ్ పార్టీ కోసం",
    whyTitle: "ట్రక్ బుక్ చేసే సులభ మార్గం",
    whyIntro: "సరుకు తరలించేవారి కోసం ఈ సైట్. ట్రిప్ ఒక్కసారి పోస్ట్ చేయండి. వాహన మ్యాచ్, కోట్ కాల్ మేము చూసుకుంటాం.",
    why1t: "ట్రిప్ చెప్పండి",
    why1p: "పికప్, డ్రాప్, అడుగులు, ఓపెన్ లేదా కంటైనర్, మోడల్, టన్నేజ్, మొబైల్. ఫారం మారదు — మీరు రాసేదే నింపండి.",
    why2t: "ముందు రూట్, తర్వాత ట్రక్",
    why2p: "పికప్-డ్రాప్ రాస్తున్నప్పుడు ట్రక్కులు స్క్రోల్ అవుతాయి. దూరం-సమయం తర్వాత మ్యాప్, సైజు రాస్తే సరిపోయే వాహనం.",
    why3t: "కోట్ మీ నంబర్‌కు",
    why3p: "సబ్మిట్ తర్వాత మేము లోడ్ చూస్తాం. కోట్, వాహన వివరాలు మీ కాంటాక్ట్‌కు వస్తాయి.",
    why4t: "పేపర్లు ట్రిప్‌తోనే",
    why4p: "బిల్టీ, POD, ఇన్‌వాయిస్, ఈ-వే బిల్ మీకు, నడిచే వాహనానికి మధ్య ఉంటాయి.",
    ctaPost: "లోడ్ పోస్ట్ చేయండి",
    ctaCities: "మేము పనిచేసే నగరాలు",
  },
  ta: {
    langLabel: "மொழி",
    langAria: "மொழி",
    pageNavAria: "பக்கம்",
    footerAria: "அடிப்பகுதி",
    navHome: "முகப்பு",
    navBook: "லாரி பதிவு",
    navRoutes: "வழிகள்",
    navLogin: "உள்நுழை",
    navProfile: "சுயவிவரம்",
    navApp: "பதிவிறக்கு",
    footerApp: "லோட் மார்க்கெட் ஆப்",
    navBookOnline: "ஆன்லைன் லாரி பதிவு",
    navTypes: "லாரி வகைகள்",
    footerTagline: "Verified Trucks — இந்தியாவில் லோட் போட்டு லாரி பதிவு செய்யுங்கள்.",
    footerServices: "நாங்கள் தரும் சேவைகள்",
    svcPackers: "பேக்கர்ஸ் அண்ட் மூவர்ஸ்",
    svcHouse: "வீடு மாற்றம்",
    svcWarehouse: "கிடங்கு",
    svcHubs: "உற்பத்தி மையங்கள்",
    svcRetail: "சில்லறை கடைகள்",
    svcCommercial: "வணிக அவுட்லெட்",
    svcInterstate: "மாநிலங்களுக்கு இடையேயான போக்குவரத்து",
    lmTitle: "Load Market — நேரடி லோட்களுக்கு ஒரே ஆப்",
    metaLine: "லோடை போடுங்கள். லாரி தேடுங்கள். ஒரே ஆப்.",
    benefitsAria: "ஆப் பயன்கள்",
    benefitOne: "100s குழுக்கள், சேனல்களுக்கு பதில் ஒரே ஆப்",
    benefitLive: "நேரடி லோட்கள்",
    benefitFilters: "அளவு மற்றும் இட வடிகட்டி",
    officialBadge: "அதிகாரப்பூர்வ Android ஆப்",
    inAppLangs: "ஆங்கிலம், இந்தி, கன்னடம், தெலுங்கு, தமிழ், மராத்தியில் இயங்கும்.",
    pageLangHint: "இணையதள மொழி",
    iconAlt: "Load Market ஆப் ஐகான்",
    factsAria: "ஆப் தகவல்",
    statTrial: "Android",
    statPass: "ஒரே ஆப்",
    statIndia: "எந்த இடமும்",
    statFilter: "அளவு வடிகட்டி",
    install: "ஆப் பதிவிறக்கு",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "Android கோப்பு இன்னும் இந்தப் பக்கத்தில் இல்லை.",
    trial: "",
    safe: "Verified Trucks அதிகாரப்பூர்வ Load Market ஆப். இந்தப் பக்கத்தில் இருந்து மட்டும் பதிவிறக்கவும்.",
    who: "இந்த ஆப் யாருக்கு?",
    rolesAria: "ஆப் யாருக்கு",
    roleProKicker: "சரக்கு அனுப்ப வேண்டும்",
    roleProTitle: "நிறுவனங்கள் & டிரான்ஸ்போர்ட்டர்கள்",
    rolePro1: "எங்கிருந்து, எங்கே, லாரி அளவு எழுதுங்கள்.",
    rolePro2: "பிட்களைப் பாருங்கள். அழைப்பு அல்லது WhatsApp.",
    rolePro3: "நம்பும் லாரிக்கு லோடைக் கொடுங்கள்.",
    rolePro4: "",
    rolePro5: "",
    roleDriverKicker: "உங்களிடம் லாரி உள்ளது",
    roleDriverTitle: "டிரைவர்கள் & உரிமையாளர்கள்",
    roleDriver1: "அருகிலுள்ள லோட்களைப் பாருங்கள்.",
    roleDriver2: "அளவு, ஓபன் அல்லது மூடிய பாடி தேர்வு.",
    roleDriver3: "பிட் போட்டு, பேசி, பயணம் தொடங்குங்கள்.",
    roleDriver4: "",
    roleDriver5: "",
    oneLine: "100s குழுக்கள், சேனல்களுக்கு பதில் ஒரே ஆப்.",
    supportTitle: "உதவி",
    priceDt: "",
    priceDd: "",
    payDt: "",
    payDd: "",
    safetyDt: "உதவி",
    safetyDd: "help@verifiedtrucks.com",
    langsDt: "ஆப் மொழிகள்",
    langsDd: "ஆங்கிலம், இந்தி, கன்னடம், தெலுங்கு, தமிழ், மராத்தி",
    offeredDt: "வழங்குபவர்",
    offeredDd: "Verified Trucks",
    sizeDt: "அளவு",
    sizeDd: "இந்த இணையதள Android ஆப்",
    contactDt: "தொடர்பு",
    howTitle: "போனில் நிறுவுதல்",
    how1: "<strong>ஆப் பதிவிறக்கு</strong> அழுத்தவும். கோப்பு Downloadsக்குச் செல்லும்.",
    how2: "கோப்பைத் திறக்கவும். கேட்டால் நிறுவ அனுமதிக்கவும்.",
    how3: "Load Market திறக்கவும்.",
    how4: "",
    helpHint: "போன் தடுத்ததா? <strong>Files → Downloads → Load-Market.apk</strong> திறக்கவும். உதவி: <a href=\"mailto:help@verifiedtrucks.com\">help@verifiedtrucks.com</a>",
    blockTitle: "",
    blockChrome: "",
    blockUnknown: "",
    blockProtect: "",
    blockOem: "",
    blockFile: "",
    notVirus: "",
    heroTitle: "இந்தியாவின் #1 வேகமான வாகன இடம் பெறும் தளம்",
    heroLead: "லோடை போடுங்கள். லாரி பெறுங்கள். பிக்அப், டிராப், அளவு, எடை சொல்லுங்கள் — மேற்கோள் உங்கள் எண்ணுக்கு வரும்.",
    formHeading: "லாரி பதிவு செய்யுங்கள்",
    labelLoading: "ஏற்றும் இடம்",
    labelUnloading: "இறக்கும் இடம்",
    phCity: "நகரம் அல்லது பகுதி",
    labelSize: "அளவு (அடி)",
    labelBody: "ஓபன் அல்லது கன்டெய்னர்",
    bodySelect: "பாடி வகை தேர்வு",
    bodyOpen: "ஓபன்",
    bodyContainer: "கன்டெய்னர்",
    labelModel: "வாகன மாடல்",
    vehicleSelect: "வாகனம் தேர்வு",
    labelTonnage: "டன் எடை",
    labelPhone: "கைபேசி எண்",
    phPhone: "10 இலக்க மொபைல்",
    bookNow: "இப்போது பதிவு",
    posting: "போஸ்ட் ஆகிறது…",
    postedKicker: "லோட் போஸ்ட் ஆனது",
    postedTitle: "பயண விவரம்",
    dtFrom: "இருந்து",
    dtTo: "வரை",
    dtDistance: "தூரம்",
    dtTime: "பயண நேரம்",
    dtSize: "அளவு",
    dtWeight: "எடை",
    preparingQuote: "மேற்கோள் தயாராகிறது",
    preparingCopy: "உறுதிக்குப் பிறகு விரைவில் வாகனம் ஒதுக்கப்படும்",
    bookedTitle: "வாகனம் பதிவானது",
    bookedCopy: "உங்கள் லாரி உறுதி. வாகன விவரம் உங்கள் எண்ணுக்கு அனுப்புவோம்.",
    fillAll: "தயவுசெய்து அனைத்து விவரமும் நிரப்புங்கள்.",
    badPhone: "சரியான 10 இலக்க மொபைல் எண் கொடுங்கள்.",
    postFail: "லோடை போஸ்ட் செய்ய முடியவில்லை.",
    bufferNote: "ஏற்றம் மற்றும் இறக்கத்தில் 2 மணி நேர இடைவெளி உள்ளது.",
    whyKicker: "லோட் கட்சிக்கு",
    whyTitle: "லாரி பதிவு செய்ய எளிய வழி",
    whyIntro: "சரக்கு அனுப்புபவர்களுக்கான தளம் இது. பயணத்தை ஒரு முறை போடுங்கள். வாகனப் பொருத்தம் மற்றும் மேற்கோள் அழைப்பை நாங்கள் பார்த்துக்கொள்கிறோம்.",
    why1t: "பயணத்தைச் சொல்லுங்கள்",
    why1p: "பிக்அப், டிராப், அடி, ஓபன் அல்லது கன்டெய்னர், மாடல், டன், மொபைல். படிவம் மாறாது — நீங்கள் எழுதுவதையே நிரப்புங்கள்.",
    why2t: "முதலில் வழி, பிறகு லாரி",
    why2p: "பிக்அப்-டிராப் எழுதும்போது லாரிகள் ஸ்க்ரால் ஆகும். தூரம்-நேரத்துக்குப் பிறகு வரைபடம், அளவு எழுதினால் பொருந்தும் வாகனம்.",
    why3t: "மேற்கோள் உங்கள் எண்ணுக்கு",
    why3p: "சமர்ப்பித்த பிறகு நாங்கள் லோடைப் பார்க்கிறோம். மேற்கோள் மற்றும் வாகன விவரம் உங்கள் தொடர்புக்கு வரும்.",
    why4t: "காகிதங்கள் பயணத்துடன்",
    why4p: "பில்டி, POD, இன்வாய்ஸ், இ-வே பில் உங்களுக்கும் ஓடும் வாகனத்துக்கும் இடையே இருக்கும்.",
    ctaPost: "லோடை போடுங்கள்",
    ctaCities: "நாங்கள் இயங்கும் நகரங்கள்",
  },
  mr: {
    langLabel: "भाषा",
    langAria: "भाषा",
    pageNavAria: "पेज",
    footerAria: "फूटर",
    navHome: "मुख्यपृष्ठ",
    navBook: "ट्रक बुक करा",
    navRoutes: "मार्ग",
    navLogin: "लॉगिन",
    navProfile: "प्रोफाइल",
    navApp: "डाउनलोड",
    footerApp: "लोड मार्केट अॅप",
    navBookOnline: "ऑनलाइन ट्रक बुक करा",
    navTypes: "ट्रक प्रकार",
    footerTagline: "Verified Trucks — भारतात लोड पोस्ट करा आणि ट्रक बुक करा.",
    footerServices: "आम्ही देत असलेल्या सेवा",
    svcPackers: "पॅकर्स अँड मूव्हर्स",
    svcHouse: "घर शिफ्टिंग",
    svcWarehouse: "गोदाम",
    svcHubs: "मॅन्युफॅक्चरिंग हब",
    svcRetail: "रिटेल दुकाने",
    svcCommercial: "कमर्शियल आउटलेट",
    svcInterstate: "आंतरराज्य वाहतूक",
    lmTitle: "Load Market — लाइव्ह लोडसाठी एक अॅप",
    metaLine: "लोड टाका. ट्रक शोधा. एक अॅप.",
    benefitsAria: "अॅप फायदे",
    benefitOne: "100s ग्रुप आणि चॅनेलऐवजी एक अॅप",
    benefitLive: "लाइव्ह लोड",
    benefitFilters: "साइज आणि ठिकाण फिल्टर",
    officialBadge: "अधिकृत Android अॅप",
    inAppLangs: "इंग्रजी, हिंदी, कन्नड, तेलुगू, तमिळ आणि मराठीत चालते.",
    pageLangHint: "वेबसाइट भाषा",
    iconAlt: "Load Market अॅप आयकन",
    factsAria: "अॅप माहिती",
    statTrial: "Android",
    statPass: "एक अॅप",
    statIndia: "कोणतेही ठिकाण",
    statFilter: "साइज फिल्टर",
    install: "अॅप डाउनलोड करा",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "Android फाइल अजून या पानावर नाही.",
    trial: "",
    safe: "Verified Trucks चे अधिकृत Load Market अॅप. फक्त या पानावरून डाउनलोड करा.",
    who: "हे अॅप कोणासाठी?",
    rolesAria: "अॅप कोणासाठी",
    roleProKicker: "माल हलवायचा आहे",
    roleProTitle: "कंपनी आणि ट्रान्सपोर्टर",
    rolePro1: "कुठून, कुठपर्यंत, ट्रक साइज लिहा.",
    rolePro2: "बिड पाहा. कॉल किंवा WhatsApp.",
    rolePro3: "विश्वास वाटेल त्या ट्रकला लोड द्या.",
    rolePro4: "",
    rolePro5: "",
    roleDriverKicker: "तुमच्याकडे ट्रक आहे",
    roleDriverTitle: "ड्रायव्हर आणि मालक",
    roleDriver1: "जवळचे लोड पहा.",
    roleDriver2: "साइज, ओपन किंवा क्लोज्ड बॉडी निवडा.",
    roleDriver3: "बिड करा, बोला, ट्रिप सुरू करा.",
    roleDriver4: "",
    roleDriver5: "",
    oneLine: "100s ग्रुप आणि चॅनेलऐवजी एक अॅप.",
    supportTitle: "मदत",
    priceDt: "",
    priceDd: "",
    payDt: "",
    payDd: "",
    safetyDt: "मदत",
    safetyDd: "help@verifiedtrucks.com",
    langsDt: "अॅप भाषा",
    langsDd: "इंग्रजी, हिंदी, कन्नड, तेलुगू, तमिळ, मराठी",
    offeredDt: "द्वारे",
    offeredDd: "Verified Trucks",
    sizeDt: "साइज",
    sizeDd: "या वेबसाइटवरील Android अॅप",
    contactDt: "संपर्क",
    howTitle: "फोनवर इंस्टॉल",
    how1: "<strong>अॅप डाउनलोड करा</strong> दाबा. फाइल Downloads मध्ये जाईल.",
    how2: "फाइल उघडा. विचारल्यास इंस्टॉलची परवानगी द्या.",
    how3: "Load Market उघडा.",
    how4: "",
    helpHint: "फोनाने थांबवले? <strong>Files → Downloads → Load-Market.apk</strong> उघडा. मदत: <a href=\"mailto:help@verifiedtrucks.com\">help@verifiedtrucks.com</a>",
    blockTitle: "",
    blockChrome: "",
    blockUnknown: "",
    blockProtect: "",
    blockOem: "",
    blockFile: "",
    notVirus: "",
    heroTitle: "भारताचे #1 सर्वात वेगवान वाहन प्लेसमेंट प्लॅटफॉर्म",
    heroLead: "लोड पोस्ट करा. ट्रक मिळवा. पिकअप, ड्रॉप, साइज आणि वजन सांगा — कोटेशन तुमच्या नंबरवर येईल.",
    formHeading: "ट्रक बुक करा",
    labelLoading: "लोडिंग ठिकाण",
    labelUnloading: "अनलोडिंग ठिकाण",
    phCity: "शहर किंवा परिसर",
    labelSize: "साइज (फूट)",
    labelBody: "ओपन किंवा कंटेनर",
    bodySelect: "बॉडी प्रकार निवडा",
    bodyOpen: "ओपन",
    bodyContainer: "कंटेनर",
    labelModel: "वाहन मॉडेल",
    vehicleSelect: "वाहन निवडा",
    labelTonnage: "टनेज",
    labelPhone: "मोबाइल नंबर",
    phPhone: "10 अंकी मोबाइल",
    bookNow: "आता बुक करा",
    posting: "पोस्ट होत आहे…",
    postedKicker: "लोड पोस्ट झाले",
    postedTitle: "ट्रिप तपशील",
    dtFrom: "पासून",
    dtTo: "पर्यंत",
    dtDistance: "अंतर",
    dtTime: "प्रवासाची वेळ",
    dtSize: "साइज",
    dtWeight: "वजन",
    preparingQuote: "कोटेशन तयार होत आहे",
    preparingCopy: "कन्फर्मेशननंतर लवकरच वाहन नेमले जाईल",
    bookedTitle: "वाहन बुक झाले",
    bookedCopy: "तुमचा ट्रक कन्फर्म आहे. वाहनाची माहिती तुमच्या नंबरवर पाठवू.",
    fillAll: "कृपया सर्व माहिती भरा.",
    badPhone: "कृपया योग्य 10 अंकी मोबाइल नंबर लिहा.",
    postFail: "लोड पोस्ट करता आले नाही.",
    bufferNote: "लोडिंग आणि अनलोडिंगवर 2 तासांचा बफर आहे.",
    whyKicker: "लोड पार्टीसाठी",
    whyTitle: "ट्रक बुक करण्याचा सोपा मार्ग",
    whyIntro: "माल हलवायचा आहे त्यांच्यासाठी ही साइट. ट्रिप एकदा पोस्ट करा. वाहन जुळवणे आणि कोटेशन कॉल आम्ही करतो.",
    why1t: "ट्रिप सांगा",
    why1p: "पिकअप, ड्रॉप, फूट, ओपन किंवा कंटेनर, मॉडेल, टनेज आणि मोबाइल. फॉर्म बदलत नाही — तुम्ही लिहिता तेच भरा.",
    why2t: "आधी मार्ग, नंतर ट्रक",
    why2p: "पिकअप-ड्रॉप भरताना ट्रक स्क्रोल होतात. अंतर-वेळेनंतर नकाशा, साइज लिहिल्यावर जुळणारे वाहन.",
    why3t: "कोटेशन तुमच्या नंबरवर",
    why3p: "सबमिट केल्यावर आम्ही लोड पाहतो. कोटेशन आणि वाहन माहिती तुमच्या कॉन्टॅक्टवर येते.",
    why4t: "कागदपत्रे ट्रिपसोबत",
    why4p: "बिल्टी, POD, इनव्हॉइस आणि ई-वे बिल तुम्ही आणि चालत्या वाहनामध्ये राहतात.",
    ctaPost: "लोड पोस्ट करा",
    ctaCities: "आम्ही चालतो ती शहरे",
  },
};

let current = "en";
let profileMode = false;

export function t(key) {
  const pack = STRINGS[current] || STRINGS.en;
  return pack[key] ?? STRINGS.en[key] ?? key;
}

function fill(el, key, html) {
  if (!el || !key) return;
  const value = t(key);
  if (html) el.innerHTML = value;
  else el.textContent = value;
}

function setLastText(el, key) {
  if (!el) return;
  const value = t(key);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let last = null;
  while (walker.nextNode()) {
    if (walker.currentNode.textContent.trim()) last = walker.currentNode;
  }
  if (last) last.textContent = value;
  else el.append(value);
}

function hrefKey(href, el) {
  if (!href) return "";
  const path = href.split("?")[0];
  if (path === "/" || path.endsWith("/index.html") || path.endsWith("#home") || path === "#home") return "navHome";
  if (path.endsWith("#book") || path === "#book") return "navBook";
  if (path.endsWith("/routes.html")) return "navRoutes";
  if (path.endsWith("/load-market.html")) {
    return el?.closest(".site-footer") ? "footerApp" : "navApp";
  }
  if (path.endsWith("/book-truck-online.html")) return "navBookOnline";
  if (path.endsWith("/truck-types.html")) return "navTypes";
  if (path.endsWith("/profile.html")) return profileMode ? "navProfile" : "navLogin";
  return "";
}

function applyMapped() {
  document.querySelectorAll(".site-nav a, .site-footer nav a").forEach((a) => {
    const key = a.dataset.i18nNav || hrefKey(a.getAttribute("href"), a);
    if (key) a.textContent = t(key);
  });
  document.querySelectorAll('.site-nav[aria-label]').forEach((n) => n.setAttribute("aria-label", t("pageNavAria")));
  document.querySelectorAll('.site-footer nav[aria-label]').forEach((n) => n.setAttribute("aria-label", t("footerAria")));

  const tag = document.querySelector(".footer-inner > p");
  if (tag) tag.innerHTML = `<strong>Verified Trucks</strong> — ${t("footerTagline").replace(/^Verified Trucks — /, "")}`;
  const servicesTitle = document.querySelector(".footer-services-title");
  if (servicesTitle) servicesTitle.textContent = t("footerServices");
  const svcKeys = ["svcPackers", "svcHouse", "svcWarehouse", "svcHubs", "svcRetail", "svcCommercial", "svcInterstate"];
  document.querySelectorAll(".footer-services li").forEach((li, i) => {
    if (svcKeys[i]) li.textContent = t(svcKeys[i]);
  });

  const heroH1 = document.querySelector(".hero-intro h1");
  if (heroH1) heroH1.textContent = t("heroTitle");
  const heroLead = document.querySelector(".hero-lead");
  if (heroLead) heroLead.textContent = t("heroLead");
  setLastText(document.getElementById("form-heading"), "formHeading");
  setLastText(document.querySelector('label[for="loading-location"]'), "labelLoading");
  setLastText(document.querySelector('label[for="unloading-location"]'), "labelUnloading");
  setLastText(document.querySelector('label[for="size-feet"]'), "labelSize");
  setLastText(document.querySelector('label[for="body-type"]'), "labelBody");
  setLastText(document.querySelector('label[for="vehicle-model"]'), "labelModel");
  setLastText(document.querySelector('label[for="tonnage"]'), "labelTonnage");
  setLastText(document.querySelector('label[for="contact-phone"]'), "labelPhone");
  document.querySelectorAll("#loading-location, #unloading-location").forEach((el) => {
    el.placeholder = t("phCity");
  });
  const phone = document.getElementById("contact-phone");
  if (phone) phone.placeholder = t("phPhone");
  const bodyBlank = document.querySelector('#body-type option[value=""]');
  if (bodyBlank) bodyBlank.textContent = t("bodySelect");
  const bodyOpen = document.querySelector('#body-type option[value="open"]');
  if (bodyOpen) bodyOpen.textContent = t("bodyOpen");
  const bodyContainer = document.querySelector('#body-type option[value="container"]');
  if (bodyContainer) bodyContainer.textContent = t("bodyContainer");
  const vehicleBlank = document.querySelector('#vehicle-model option[value=""]');
  if (vehicleBlank) vehicleBlank.textContent = t("vehicleSelect");
  const submit = document.getElementById("submit-btn");
  if (submit && submit.dataset.busy !== "1") submit.textContent = t("bookNow");
  const kicker = document.querySelector(".premium-kicker");
  if (kicker) kicker.textContent = t("postedKicker");
  const postedTitle = document.getElementById("posted-card-title");
  if (postedTitle) postedTitle.textContent = t("postedTitle");
  const dts = document.querySelectorAll(".posted-facts dt");
  ["dtFrom", "dtTo", "dtDistance", "dtTime", "dtSize", "dtWeight"].forEach((key, i) => {
    if (dts[i]) dts[i].textContent = t(key);
  });
  const routeDts = document.querySelectorAll(".route-stats dt");
  if (routeDts[0]) routeDts[0].textContent = t("dtDistance");
  if (routeDts[1]) routeDts[1].textContent = t("dtTime");
  const buffer = document.getElementById("route-buffer-note");
  if (buffer) buffer.textContent = t("bufferNote");
  const whyKicker = document.querySelector(".why .section-kicker");
  if (whyKicker) whyKicker.textContent = t("whyKicker");
  const whyTitle = document.querySelector(".why > h2");
  if (whyTitle) whyTitle.textContent = t("whyTitle");
  const whyIntro = document.querySelector(".why-intro");
  if (whyIntro) whyIntro.textContent = t("whyIntro");
  const cards = document.querySelectorAll(".why-card");
  [
    ["why1t", "why1p"],
    ["why2t", "why2p"],
    ["why3t", "why3p"],
    ["why4t", "why4p"],
  ].forEach((pair, i) => {
    const h = cards[i]?.querySelector("h3");
    const p = cards[i]?.querySelector("p");
    if (h) h.textContent = t(pair[0]);
    if (p) p.textContent = t(pair[1]);
  });
  document.querySelectorAll(".cta-btn").forEach((a) => {
    const href = a.getAttribute("href") || "";
    if (href.includes("#book")) a.textContent = t("ctaPost");
    else if (href.includes("load-market")) a.textContent = t("navApp");
    else if (href.includes("routes")) a.textContent = t("ctaCities");
  });
}

export function applyLang(lang) {
  const lockEnglish = document.body?.classList.contains("lm-body");
  current = lockEnglish ? "en" : STRINGS[lang] ? lang : "en";
  document.documentElement.lang = current;
  document.documentElement.dataset.lang = current;
  if (!lockEnglish) {
    try {
      localStorage.setItem(STORAGE_KEY, current);
    } catch {
      /* ignore */
    }
  }
  document.querySelectorAll("[data-i18n]").forEach((el) => fill(el, el.getAttribute("data-i18n"), false));
  document.querySelectorAll("[data-i18n-html]").forEach((el) => fill(el, el.getAttribute("data-i18n-html"), true));
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
  });
  document.querySelectorAll("[data-i18n-alt]").forEach((el) => {
    el.setAttribute("alt", t(el.getAttribute("data-i18n-alt")));
  });
  if (document.body?.classList.contains("lm-body") || document.body?.classList.contains("play-body")) document.title = t("lmTitle");
  applyMapped();
  document.querySelectorAll(".lang-pills [data-lang]").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.getAttribute("data-lang") === current ? "true" : "false");
  });
  document.dispatchEvent(new CustomEvent("vt-lang", { detail: current }));
}

export function setProfileMode(on) {
  profileMode = Boolean(on);
  applyMapped();
}

function mountFonts() {
  if (document.getElementById("vt-i18n-fonts")) return;
  const link = document.createElement("link");
  link.id = "vt-i18n-fonts";
  link.rel = "stylesheet";
  link.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+Kannada:wght@400;600;700&family=Noto+Sans+Tamil:wght@400;600;700&family=Noto+Sans+Telugu:wght@400;600;700&display=swap";
  document.head.append(link);
}

function bindLangControls() {
  if (document.documentElement.dataset.vtLangBound === "1") return;
  document.documentElement.dataset.vtLangBound = "1";
  document.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-lang]");
    if (!btn || btn.tagName === "SELECT") return;
    const lang = btn.getAttribute("data-lang");
    if (lang) applyLang(lang);
  });
}

function readLang() {
  const params = new URLSearchParams(location.search);
  const fromUrl = params.get("lang");
  if (fromUrl && STRINGS[fromUrl]) return fromUrl;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && STRINGS[saved]) return saved;
  } catch {
    /* ignore */
  }
  return "en";
}

export function currentLang() {
  return current;
}

function start() {
  mountFonts();
  bindLangControls();
  current = readLang();
  applyLang(current);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();

window.vtApplyLang = applyLang;
window.vtT = t;
