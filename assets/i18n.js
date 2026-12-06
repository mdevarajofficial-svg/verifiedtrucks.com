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
    navApp: "Download App",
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
    lmTitle: "Download App — Load Market",
    metaLine: "For companies, transporters, drivers and truck owners",
    officialBadge: "Official Android app",
    inAppLangs: "The Load Market app is available in English, Hindi, Kannada, Telugu, Tamil and Marathi.",
    pageLangHint: "Website language",
    iconAlt: "Load Market app icon, white M on blue",
    factsAria: "App facts",
    statTrial: "Free trial",
    statPass: "1 month pass",
    statIndia: "Any location",
    statFilter: "Size filters",
    install: "Install",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "The Android file is not on this page yet. The Install button will start the download as soon as the package is published here.",
    trial: "7 days free. Then ₹250 for 1 month. Pay with Razorpay (UPI, card, net banking).",
    safe: "Safe to install from this page. This is the official Load Market Android file from Verified Trucks (checked as a real app package). Do not install it from a WhatsApp group.",
    who: "Who should install this app?",
    rolesAria: "Who the app is for",
    roleProKicker: "If you have goods to move",
    roleProTitle: "Company owners & transporters",
    rolePro1: "Post the load: from, to, size, open or closed body.",
    rolePro2: "See every bid and the price.",
    rolePro3: "Call all bidders. Talk on WhatsApp if you want.",
    rolePro4: "Check the person and their documents.",
    rolePro5: "Accept the bid you trust and give the load.",
    roleDriverKicker: "If you have a truck",
    roleDriverTitle: "Drivers & vehicle owners",
    roleDriver1: "Open Find loads.",
    roleDriver2: "Filter by location, feet size, open or closed body.",
    roleDriver3: "Bid on the load that fits your vehicle.",
    roleDriver4: "Talk on call or WhatsApp if the company calls you.",
    roleDriver5: "Share papers, get the load, start the trip.",
    oneLine: "One app. Not 100s of WhatsApp groups. Same Install button for everyone.",
    supportTitle: "App support",
    priceDt: "Price",
    priceDd: "7 days free, then ₹250 for 1 month unlimited use",
    payDt: "Payment",
    payDd: "Razorpay — UPI, debit/credit card, net banking",
    safetyDt: "Safety",
    safetyDd: "Official file from Verified Trucks. Support: help@verifiedtrucks.com",
    langsDt: "App languages",
    langsDd: "English, Hindi, Kannada, Telugu, Tamil, Marathi",
    offeredDt: "Offered by",
    offeredDd: "Verified Trucks",
    sizeDt: "Size",
    sizeDd: "Android APK from this website",
    contactDt: "Contact",
    howTitle: "How to install",
    how1: "Tap <strong>Install</strong> on this page. The Load Market file (about 26 MB) saves to Downloads.",
    how2: "Open the file from the download bar, Chrome Downloads, or the Files app.",
    how3: "If Android asks “Install unknown apps?”, tap <strong>Settings</strong> and allow Chrome (or Files) for this install only. Go back and tap Install again.",
    how4: "Open Load Market. Use the 7-day free trial. After that, pay ₹250 for 1 month inside the app with Razorpay.",
    blockTitle: "If the phone blocks the install",
    blockChrome: "<strong>Chrome says the file is harmful:</strong> tap the menu on that warning → <strong>Download anyway</strong>. This file comes from verifiedtrucks.com, not a random link.",
    blockUnknown: "<strong>“For your security, your phone is not allowed to install unknown apps”:</strong> Settings → Apps → Chrome (or Files) → Install unknown apps → Allow. You can turn this off again after Load Market is installed.",
    blockProtect: "<strong>Play Protect warning:</strong> tap <strong>More details</strong> → <strong>Install anyway</strong> if you chose this download from our site. Do not turn Play Protect off for the whole phone.",
    blockOem: "<strong>Samsung / Xiaomi extra security:</strong> look for Install unknown apps, Privacy protection, or Security → Install via USB / via files, and allow only this install.",
    blockFile: "<strong>File does not open:</strong> open Files → Downloads → <code>Load-Market.apk</code> → Install.",
    notVirus: "Load Market is not a virus. Android shows these screens for any app that is not yet on the Play Store. We scan the file on this website before people can Install it.",
    heroTitle: "India's #1 Fastest Vehicle Placement Platform",
    heroLead: "Post your load. Get a truck. Share pickup, drop, size and weight — we send the quote to your number.",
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
    whyKicker: "For load parties",
    whyTitle: "A simple way to book a truck",
    whyIntro: "This site is for people who have goods to move. Post the trip once. We handle matching a vehicle and calling you back with a quote.",
    why1t: "Tell us the trip",
    why1p: "Pickup, drop, feet, open or container, model, tonnage, and your mobile. The form does not change — fill what you already use.",
    why2t: "See the route, then the truck",
    why2p: "Trucks scroll while you enter pickup and drop. The map appears after distance and time, then the matching vehicle when you type size.",
    why3t: "Quote on your number",
    why3p: "After you submit, we work the load. The quote and vehicle details come to the contact you entered.",
    why4t: "Paperwork stays with the trip",
    why4p: "Bilty, POD, invoice and e-way bill stay between you and the running vehicle, as Indian road freight usually requires.",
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
    navApp: "ऐप डाउनलोड",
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
    lmTitle: "Load Market — लोड, बिड और ट्रक के लिए Android ऐप",
    metaLine: "कंपनी, ट्रांसपोर्टर, ड्राइवर और ट्रक मालिकों के लिए",
    officialBadge: "आधिकारिक Android ऐप",
    inAppLangs: "Load Market ऐप अंग्रेज़ी, हिन्दी, कन्नड़, तेलुगु, तमिल और मराठी में उपलब्ध है।",
    pageLangHint: "वेबसाइट की भाषा",
    iconAlt: "Load Market ऐप आइकन, नीले पर सफेद M",
    factsAria: "ऐप की जानकारी",
    statTrial: "मुफ्त ट्रायल",
    statPass: "1 महीना पास",
    statIndia: "कोई भी जगह",
    statFilter: "साइज़ फ़िल्टर",
    install: "इंस्टॉल करें",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "Android फ़ाइल अभी इस पेज पर नहीं है। पैकेज आने के बाद इंस्टॉल से डाउनलोड शुरू होगा।",
    trial: "7 दिन मुफ्त। फिर 1 महीने के लिए ₹250। Razorpay से भुगतान (UPI, कार्ड, नेट बैंकिंग)।",
    safe: "इस पेज से इंस्टॉल करना सुरक्षित है। यह Verified Trucks की आधिकारिक Load Market फ़ाइल है। WhatsApp ग्रुप से इंस्टॉल न करें।",
    who: "यह ऐप किसे इंस्टॉल करना चाहिए?",
    rolesAria: "ऐप किसके लिए है",
    roleProKicker: "अगर आपको माल ढोना है",
    roleProTitle: "कंपनी मालिक और ट्रांसपोर्टर",
    rolePro1: "लोड पोस्ट करें: कहाँ से, कहाँ तक, साइज़, ओपन या क्लोज़्ड बॉडी।",
    rolePro2: "हर बिड और कीमत देखें।",
    rolePro3: "सभी बिडर्स को कॉल करें। चाहें तो WhatsApp पर बात करें।",
    rolePro4: "व्यक्ति और उनके कागज़ जाँचें।",
    rolePro5: "जिस बिड पर भरोसा हो उसे स्वीकार करें और लोड दें।",
    roleDriverKicker: "अगर आपके पास ट्रक है",
    roleDriverTitle: "ड्राइवर और वाहन मालिक",
    roleDriver1: "Find loads खोलें।",
    roleDriver2: "जगह, फीट साइज़, ओपन या क्लोज़्ड बॉडी से फ़िल्टर करें।",
    roleDriver3: "जो लोड आपके वाहन पर फिट हो, उस पर बिड करें।",
    roleDriver4: "कंपनी कॉल करे तो फोन या WhatsApp पर बात करें।",
    roleDriver5: "कागज़ भेजें, लोड लें, ट्रिप शुरू करें।",
    oneLine: "एक ऐप। सैकड़ों WhatsApp ग्रुप नहीं। सबके लिए वही इंस्टॉल बटन।",
    supportTitle: "ऐप सपोर्ट",
    priceDt: "कीमत",
    priceDd: "7 दिन मुफ्त, फिर 1 महीने अनलिमिटेड के लिए ₹250",
    payDt: "भुगतान",
    payDd: "Razorpay — UPI, डेबिट/क्रेडिट कार्ड, नेट बैंकिंग",
    safetyDt: "सुरक्षा",
    safetyDd: "Verified Trucks की आधिकारिक फ़ाइल। सहायता: help@verifiedtrucks.com",
    langsDt: "ऐप की भाषाएँ",
    langsDd: "अंग्रेज़ी, हिन्दी, कन्नड़, तेलुगु, तमिल, मराठी",
    offeredDt: "द्वारा",
    offeredDd: "Verified Trucks",
    sizeDt: "साइज़",
    sizeDd: "इस वेबसाइट से Android APK",
    contactDt: "संपर्क",
    howTitle: "इंस्टॉल कैसे करें",
    how1: "इस पेज पर <strong>इंस्टॉल करें</strong> दबाएँ। Load Market फ़ाइल (लगभग 26 MB) Downloads में सेव होगी।",
    how2: "डाउनलोड बार, Chrome Downloads, या Files ऐप से फ़ाइल खोलें।",
    how3: "अगर Android पूछे “Install unknown apps?”, तो <strong>Settings</strong> दबाएँ और सिर्फ इस इंस्टॉल के लिए Chrome (या Files) को अनुमति दें। वापस आकर फिर इंस्टॉल दबाएँ।",
    how4: "Load Market खोलें। 7 दिन का मुफ्त ट्रायल चलाएँ। बाद में ऐप के अंदर Razorpay से 1 महीने के लिए ₹250 दें।",
    blockTitle: "अगर फोन इंस्टॉल रोक दे",
    blockChrome: "<strong>Chrome कहे फ़ाइल हानिकारक है:</strong> उस चेतावनी के मेनू पर जाएँ → <strong>Download anyway</strong>। यह फ़ाइल verifiedtrucks.com से है, किसी अनजान लिंक से नहीं।",
    blockUnknown: "<strong>“सुरक्षा के लिए फोन अज्ञात ऐप इंस्टॉल नहीं कर सकता”:</strong> Settings → Apps → Chrome (या Files) → Install unknown apps → Allow। Load Market लगने के बाद इसे बंद कर सकते हैं।",
    blockProtect: "<strong>Play Protect चेतावनी:</strong> हमारी साइट से डाउनलोड किया है तो <strong>More details</strong> → <strong>Install anyway</strong>। पूरे फोन का Play Protect बंद न करें।",
    blockOem: "<strong>Samsung / Xiaomi अतिरिक्त सुरक्षा:</strong> Install unknown apps, Privacy protection, या Security में सिर्फ इस इंस्टॉल की अनुमति दें।",
    blockFile: "<strong>फ़ाइल न खुले:</strong> Files → Downloads → <code>Load-Market.apk</code> → Install।",
    notVirus: "Load Market वायरस नहीं है। Play Store पर न होने वाले ऐप के लिए Android ये स्क्रीन दिखाता है। इंस्टॉल से पहले हम इस वेबसाइट की फ़ाइल जाँचते हैं।",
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
    navApp: "ಆಪ್ ಡೌನ್‌ಲೋಡ್",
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
    lmTitle: "Load Market — ಲೋಡ್, ಬಿಡ್ ಮತ್ತು ಟ್ರಕ್ Android ಆಪ್",
    metaLine: "ಕಂಪನಿ, ಟ್ರಾನ್ಸ್‌ಪೋರ್ಟರ್, ಡ್ರೈವರ್ ಮತ್ತು ಟ್ರಕ್ ಮಾಲೀಕರಿಗೆ",
    officialBadge: "ಅಧಿಕೃತ Android ಆಪ್",
    inAppLangs: "Load Market ಆಪ್ ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ, ಕನ್ನಡ, ತೆಲುಗು, ತಮಿಳು ಮತ್ತು ಮರಾಠಿಯಲ್ಲಿ ಲಭ್ಯ.",
    pageLangHint: "ವೆಬ್‌ಸೈಟ್ ಭಾಷೆ",
    iconAlt: "Load Market ಆಪ್ ಐಕಾನ್, ನೀಲಿಯ ಮೇಲೆ ಬಿಳಿ M",
    factsAria: "ಆಪ್ ಮಾಹಿತಿ",
    statTrial: "ಉಚಿತ ಟ್ರಯಲ್",
    statPass: "1 ತಿಂಗಳ ಪಾಸ್",
    statIndia: "ಯಾವುದೇ ಸ್ಥಳ",
    statFilter: "ಸೈಜ್ ಫಿಲ್ಟರ್",
    install: "ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "Android ಫೈಲ್ ಇನ್ನೂ ಈ ಪುಟದಲ್ಲಿ ಇಲ್ಲ. ಪ್ಯಾಕೇಜ್ ಬಂದ ಮೇಲೆ ಇನ್‌ಸ್ಟಾಲ್ ಡೌನ್‌ಲೋಡ್ ಆರಂಭಿಸುತ್ತದೆ.",
    trial: "7 ದಿನ ಉಚಿತ. ನಂತರ 1 ತಿಂಗಳಿಗೆ ₹250. Razorpay ನಲ್ಲಿ ಪಾವತಿ (UPI, ಕಾರ್ಡ್, ನೆಟ್ ಬ್ಯಾಂಕಿಂಗ್).",
    safe: "ಈ ಪುಟದಿಂದ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡುವುದು ಸುರಕ್ಷಿತ. ಇದು Verified Trucks ಅಧಿಕೃತ Load Market ಫೈಲ್. WhatsApp ಗ್ರೂಪ್‌ನಿಂದ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಬೇಡಿ.",
    who: "ಈ ಆಪ್ ಯಾರು ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಬೇಕು?",
    rolesAria: "ಆಪ್ ಯಾರಿಗೆ",
    roleProKicker: "ಸರಕು ಸಾಗಿಸಬೇಕಾದರೆ",
    roleProTitle: "ಕಂಪನಿ ಮಾಲೀಕರು ಮತ್ತು ಟ್ರಾನ್ಸ್‌ಪೋರ್ಟರ್",
    rolePro1: "ಲೋಡ್ ಹಾಕಿ: ಎಲ್ಲಿಂದ, ಎಲ್ಲಿಗೆ, ಸೈಜ್, ಓಪನ್ ಅಥವಾ ಕ್ಲೋಸ್ಡ್ ಬಾಡಿ.",
    rolePro2: "ಪ್ರತಿ ಬಿಡ್ ಮತ್ತು ಬೆಲೆ ನೋಡಿ.",
    rolePro3: "ಎಲ್ಲಾ ಬಿಡರ್‌ಗಳಿಗೆ ಕರೆ ಮಾಡಿ. ಬೇಕಾದರೆ WhatsApp ನಲ್ಲಿ ಮಾತನಾಡಿ.",
    rolePro4: "ವ್ಯಕ್ತಿ ಮತ್ತು ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.",
    rolePro5: "ನಂಬುವ ಬಿಡ್ ಸ್ವೀಕರಿಸಿ, ಲೋಡ್ ಕೊಡಿ.",
    roleDriverKicker: "ನಿಮ್ಮ ಬಳಿ ಟ್ರಕ್ ಇದ್ದರೆ",
    roleDriverTitle: "ಡ್ರೈವರ್ ಮತ್ತು ವಾಹನ ಮಾಲೀಕರು",
    roleDriver1: "Find loads ತೆರೆಯಿರಿ.",
    roleDriver2: "ಸ್ಥಳ, ಅಡಿ ಸೈಜ್, ಓಪನ್ ಅಥವಾ ಕ್ಲೋಸ್ಡ್ ಬಾಡಿ ಫಿಲ್ಟರ್ ಮಾಡಿ.",
    roleDriver3: "ನಿಮ್ಮ ವಾಹನಕ್ಕೆ ಸರಿಹೊಂದುವ ಲೋಡ್‌ಗೆ ಬಿಡ್ ಹಾಕಿ.",
    roleDriver4: "ಕಂಪನಿ ಕರೆ ಮಾಡಿದರೆ ಫೋನ್ ಅಥವಾ WhatsApp ನಲ್ಲಿ ಮಾತನಾಡಿ.",
    roleDriver5: "ಕಾಗದ ಪತ್ರ ಕಳುಹಿಸಿ, ಲೋಡ್ ತೆಗೆದುಕೊಂಡು ಟ್ರಿಪ್ ಶುರು ಮಾಡಿ.",
    oneLine: "ಒಂದು ಆಪ್. ನೂರಾರು WhatsApp ಗ್ರೂಪ್ ಅಲ್ಲ. ಎಲ್ಲರಿಗೂ ಅದೇ ಇನ್‌ಸ್ಟಾಲ್ ಬಟನ್.",
    supportTitle: "ಆಪ್ ಸಪೋರ್ಟ್",
    priceDt: "ಬೆಲೆ",
    priceDd: "7 ದಿನ ಉಚಿತ, ನಂತರ 1 ತಿಂಗಳ ಅನ್‌ಲಿಮಿಟೆಡ್‌ಗೆ ₹250",
    payDt: "ಪಾವತಿ",
    payDd: "Razorpay — UPI, ಡೆಬಿಟ್/ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್, ನೆಟ್ ಬ್ಯಾಂಕಿಂಗ್",
    safetyDt: "ಸುರಕ್ಷತೆ",
    safetyDd: "Verified Trucks ಅಧಿಕೃತ ಫೈಲ್. ಸಹಾಯ: help@verifiedtrucks.com",
    langsDt: "ಆಪ್ ಭಾಷೆಗಳು",
    langsDd: "ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ, ಕನ್ನಡ, ತೆಲುಗು, ತಮಿಳು, ಮರಾಠಿ",
    offeredDt: "ನೀಡುವವರು",
    offeredDd: "Verified Trucks",
    sizeDt: "ಗಾತ್ರ",
    sizeDd: "ಈ ವೆಬ್‌ಸೈಟ್‌ನ Android APK",
    contactDt: "ಸಂಪರ್ಕ",
    howTitle: "ಇನ್‌ಸ್ಟಾಲ್ ಹೇಗೆ",
    how1: "ಈ ಪುಟದಲ್ಲಿ <strong>ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ</strong> ಒತ್ತಿ. Load Market ಫೈಲ್ (ಸುಮಾರು 26 MB) Downloads ನಲ್ಲಿ ಉಳಿಯುತ್ತದೆ.",
    how2: "ಡೌನ್‌ಲೋಡ್ ಬಾರ್, Chrome Downloads ಅಥವಾ Files ಆಪ್‌ನಿಂದ ಫೈಲ್ ತೆರೆಯಿರಿ.",
    how3: "Android “Install unknown apps?” ಕೇಳಿದರೆ <strong>Settings</strong> ಒತ್ತಿ ಈ ಇನ್‌ಸ್ಟಾಲ್‌ಗೆ ಮಾತ್ರ Chrome (ಅಥವಾ Files) ಅನುಮತಿ ಕೊಡಿ. ಹಿಂದೆ ಬಂದು ಮತ್ತೆ ಇನ್‌ಸ್ಟಾಲ್ ಒತ್ತಿ.",
    how4: "Load Market ತೆರೆಯಿರಿ. 7 ದಿನದ ಉಚಿತ ಟ್ರಯಲ್ ಬಳಸಿ. ನಂತರ ಆಪ್‌ನಲ್ಲಿ Razorpay ಮೂಲಕ 1 ತಿಂಗಳಿಗೆ ₹250 ಕಟ್ಟಿ.",
    blockTitle: "ಫೋನ್ ಇನ್‌ಸ್ಟಾಲ್ ನಿಲ್ಲಿಸಿದರೆ",
    blockChrome: "<strong>Chrome ಫೈಲ್ ಹಾನಿಕಾರಕ ಎಂದರೆ:</strong> ಎಚ್ಚರಿಕೆ ಮೆನು → <strong>Download anyway</strong>. ಇದು verifiedtrucks.com ಫೈಲ್, ಯಾವುದೋ ಲಿಂಕ್ ಅಲ್ಲ.",
    blockUnknown: "<strong>“ಭದ್ರತೆಗಾಗಿ ಅಜ್ಞಾತ ಆಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಆಗುವುದಿಲ್ಲ”:</strong> Settings → Apps → Chrome (ಅಥವಾ Files) → Install unknown apps → Allow. Load Market ಆದ ನಂತರ ಇದನ್ನು ಆಫ್ ಮಾಡಬಹುದು.",
    blockProtect: "<strong>Play Protect ಎಚ್ಚರಿಕೆ:</strong> ನಮ್ಮ ಸೈಟ್‌ನಿಂದ ತೆಗೆದಿದ್ದರೆ <strong>More details</strong> → <strong>Install anyway</strong>. ಇಡೀ ಫೋನ್ Play Protect ಆಫ್ ಮಾಡಬೇಡಿ.",
    blockOem: "<strong>Samsung / Xiaomi ಹೆಚ್ಚುವರಿ ಭದ್ರತೆ:</strong> Install unknown apps ಅಥವಾ Security ನಲ್ಲಿ ಈ ಇನ್‌ಸ್ಟಾಲ್‌ಗೆ ಮಾತ್ರ ಅನುಮತಿ.",
    blockFile: "<strong>ಫೈಲ್ ತೆರೆಯದಿದ್ದರೆ:</strong> Files → Downloads → <code>Load-Market.apk</code> → Install.",
    notVirus: "Load Market ವೈರಸ್ ಅಲ್ಲ. Play Store ನಲ್ಲಿ ಇಲ್ಲದ ಆಪ್‌ಗೆ Android ಈ ಸ್ಕ್ರೀನ್ ತೋರಿಸುತ್ತದೆ. ಇನ್‌ಸ್ಟಾಲ್ ಮೊದಲು ನಾವು ಈ ಸೈಟ್‌ನ ಫೈಲ್ ಪರಿಶೀಲಿಸುತ್ತೇವೆ.",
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
    navApp: "యాప్ డౌన్‌లోడ్",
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
    lmTitle: "Load Market — లోడ్, బిడ్, ట్రక్ Android యాప్",
    metaLine: "కంపెనీలు, ట్రాన్స్‌పోర్టర్లు, డ్రైవర్లు, ట్రక్ యజమానుల కోసం",
    officialBadge: "అధికారిక Android యాప్",
    inAppLangs: "Load Market యాప్ ఇంగ్లీష్, హిందీ, కన్నడ, తెలుగు, తమిళం, మరాఠీలో అందుబాటులో ఉంది.",
    pageLangHint: "వెబ్‌సైట్ భాష",
    iconAlt: "Load Market యాప్ ఐకాన్, నీలంపై తెల్ల M",
    factsAria: "యాప్ వివరాలు",
    statTrial: "ఉచిత ట్రయల్",
    statPass: "1 నెల పాస్",
    statIndia: "ఏ ప్రాంతమైనా",
    statFilter: "సైజు ఫిల్టర్లు",
    install: "ఇన్‌స్టాల్ చేయండి",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "Android ఫైల్ ఇంకా ఈ పేజీలో లేదు. ప్యాకేజ్ వచ్చాక ఇన్‌స్టాల్ డౌన్‌లోడ్ మొదలవుతుంది.",
    trial: "7 రోజులు ఉచితం. తర్వాత 1 నెలకు ₹250. Razorpay తో చెల్లింపు (UPI, కార్డు, నెట్ బ్యాంకింగ్).",
    safe: "ఈ పేజీ నుంచి ఇన్‌స్టాల్ చేయడం సేఫ్. ఇది Verified Trucks అధికారిక Load Market ఫైల్. WhatsApp గ్రూప్ నుంచి ఇన్‌స్టాల్ చేయవద్దు.",
    who: "ఈ యాప్ ఎవరు ఇన్‌స్టాల్ చేయాలి?",
    rolesAria: "యాప్ ఎవరికి",
    roleProKicker: "సరుకు తరలించాలంటే",
    roleProTitle: "కంపెనీ యజమానులు & ట్రాన్స్‌పోర్టర్లు",
    rolePro1: "లోడ్ పోస్ట్ చేయండి: నుంచి, వరకు, సైజు, ఓపెన్ లేదా క్లోజ్డ్ బాడీ.",
    rolePro2: "ప్రతి బిడ్, ధర చూడండి.",
    rolePro3: "అన్ని బిడర్లకు కాల్ చేయండి. కావాలంటే WhatsApp లో మాట్లాడండి.",
    rolePro4: "వ్యక్తిని, పేపర్లను చెక్ చేయండి.",
    rolePro5: "నమ్మిన బిడ్ ఆమోదించి లోడ్ ఇవ్వండి.",
    roleDriverKicker: "మీ దగ్గర ట్రక్ ఉంటే",
    roleDriverTitle: "డ్రైవర్లు & వాహన యజమానులు",
    roleDriver1: "Find loads తెరవండి.",
    roleDriver2: "ప్రాంతం, అడుగుల సైజు, ఓపెన్ లేదా క్లోజ్డ్ బాడీ ఫిల్టర్ చేయండి.",
    roleDriver3: "మీ వాహనానికి సరిపోయే లోడ్‌పై బిడ్ వేయండి.",
    roleDriver4: "కంపెనీ కాల్ చేస్తే ఫోన్ లేదా WhatsApp లో మాట్లాడండి.",
    roleDriver5: "పేపర్లు పంపి, లోడ్ తీసుకుని ట్రిప్ మొదలుపెట్టండి.",
    oneLine: "ఒకే యాప్. వందల WhatsApp గ్రూపులు కాదు. అందరికీ అదే ఇన్‌స్టాల్ బటన్.",
    supportTitle: "యాప్ సపోర్ట్",
    priceDt: "ధర",
    priceDd: "7 రోజులు ఉచితం, తర్వాత 1 నెల అన్‌లిమిటెడ్‌కు ₹250",
    payDt: "చెల్లింపు",
    payDd: "Razorpay — UPI, డెబిట్/క్రెడిట్ కార్డు, నెట్ బ్యాంకింగ్",
    safetyDt: "భద్రత",
    safetyDd: "Verified Trucks అధికారిక ఫైల్. సహాయం: help@verifiedtrucks.com",
    langsDt: "యాప్ భాషలు",
    langsDd: "ఇంగ్లీష్, హిందీ, కన్నడ, తెలుగు, తమిళం, మరాఠీ",
    offeredDt: "అందించేది",
    offeredDd: "Verified Trucks",
    sizeDt: "సైజు",
    sizeDd: "ఈ వెబ్‌సైట్ Android APK",
    contactDt: "సంప్రదింపు",
    howTitle: "ఇన్‌స్టాల్ ఎలా",
    how1: "ఈ పేజీలో <strong>ఇన్‌స్టాల్ చేయండి</strong> నొక్కండి. Load Market ఫైల్ (సుమారు 26 MB) Downloads లో సేవ్ అవుతుంది.",
    how2: "డౌన్‌లోడ్ బార్, Chrome Downloads లేదా Files యాప్ నుంచి ఫైల్ తెరవండి.",
    how3: "Android “Install unknown apps?” అంటే <strong>Settings</strong> నొక్కి ఈ ఇన్‌స్టాల్‌కు మాత్రమే Chrome (లేదా Files) అనుమతి ఇవ్వండి. తిరిగి ఇన్‌స్టాల్ నొక్కండి.",
    how4: "Load Market తెరవండి. 7 రోజుల ఉచిత ట్రయల్ వాడండి. తర్వాత యాప్‌లో Razorpay తో 1 నెలకు ₹250 చెల్లించండి.",
    blockTitle: "ఫోన్ ఇన్‌స్టాల్ ఆపితే",
    blockChrome: "<strong>Chrome ఫైల్ హానికరం అంటే:</strong> వార్నింగ్ మెనూ → <strong>Download anyway</strong>. ఇది verifiedtrucks.com ఫైల్, గుర్తుతెలియని లింక్ కాదు.",
    blockUnknown: "<strong>“భద్రత కోసం అజ్ఞాత యాప్ ఇన్‌స్టాల్ కాదు”:</strong> Settings → Apps → Chrome (లేదా Files) → Install unknown apps → Allow. Load Market అయిన తర్వాత ఆపవచ్చు.",
    blockProtect: "<strong>Play Protect వార్నింగ్:</strong> మా సైట్ నుంచి తీసుకుంటే <strong>More details</strong> → <strong>Install anyway</strong>. ఫోన్ మొత్తం Play Protect ఆఫ్ చేయవద్దు.",
    blockOem: "<strong>Samsung / Xiaomi అదనపు సెక్యూరిటీ:</strong> Install unknown apps లేదా Security లో ఈ ఇన్‌స్టాల్‌కు మాత్రమే అనుమతి.",
    blockFile: "<strong>ఫైల్ తెరవకపోతే:</strong> Files → Downloads → <code>Load-Market.apk</code> → Install.",
    notVirus: "Load Market వైరస్ కాదు. Play Store లో లేని యాప్‌కు Android ఈ స్క్రీన్లు చూపిస్తుంది. ఇన్‌స్టాల్ కు ముందు ఈ సైట్ ఫైల్‌ను చెక్ చేస్తాం.",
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
    navApp: "ஆப் பதிவிறக்கு",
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
    lmTitle: "Load Market — லோட், பிட், லாரி Android ஆப்",
    metaLine: "நிறுவனங்கள், டிரான்ஸ்போர்ட்டர்கள், டிரைவர்கள், லாரி உரிமையாளர்களுக்கு",
    officialBadge: "அதிகாரப்பூர்வ Android ஆப்",
    inAppLangs: "Load Market ஆப் ஆங்கிலம், இந்தி, கன்னடம், தெலுங்கு, தமிழ், மராத்தியில் உள்ளது.",
    pageLangHint: "இணையதள மொழி",
    iconAlt: "Load Market ஆப் ஐகான், நீலத்தில் வெள்ளை M",
    factsAria: "ஆப் தகவல்",
    statTrial: "இலவச முயற்சி",
    statPass: "1 மாத பாஸ்",
    statIndia: "எந்த இடமும்",
    statFilter: "அளவு வடிகட்டி",
    install: "நிறுவு",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "Android கோப்பு இன்னும் இந்தப் பக்கத்தில் இல்லை. பேக்கேஜ் வந்ததும் நிறுவு பதிவிறக்கத்தைத் தொடங்கும்.",
    trial: "7 நாள் இலவசம். பிறகு 1 மாதத்திற்கு ₹250. Razorpay மூலம் பணம் (UPI, கார்டு, நெட் பேங்கிங்).",
    safe: "இந்தப் பக்கத்தில் இருந்து நிறுவுவது பாதுகாப்பானது. இது Verified Trucks அதிகாரப்பூர்வ Load Market கோப்பு. WhatsApp குழுவில் இருந்து நிறுவ வேண்டாம்.",
    who: "இந்த ஆப்பை யார் நிறுவ வேண்டும்?",
    rolesAria: "ஆப் யாருக்கு",
    roleProKicker: "சரக்கு அனுப்ப வேண்டுமானால்",
    roleProTitle: "நிறுவன உரிமையாளர்கள் & டிரான்ஸ்போர்ட்டர்கள்",
    rolePro1: "லோடை போடுங்கள்: எங்கிருந்து, எங்கே, அளவு, ஓபன் அல்லது மூடிய பாடி.",
    rolePro2: "ஒவ்வொரு பிட்டையும் விலையையும் பாருங்கள்.",
    rolePro3: "எல்லா பிட்டர்களுக்கும் அழைக்கவும். வேண்டுமானால் WhatsApp இல் பேசுங்கள்.",
    rolePro4: "நபரையும் ஆவணங்களையும் சரிபாருங்கள்.",
    rolePro5: "நம்பும் பிட்டை ஏற்று லோடைக் கொடுங்கள்.",
    roleDriverKicker: "உங்களிடம் லாரி இருந்தால்",
    roleDriverTitle: "டிரைவர்கள் & வாகன உரிமையாளர்கள்",
    roleDriver1: "Find loads திறக்கவும்.",
    roleDriver2: "இடம், அடி அளவு, ஓபன் அல்லது மூடிய பாடி வடிகட்டவும்.",
    roleDriver3: "உங்கள் வாகனத்துக்கு ஏற்ற லோடில் பிட் போடுங்கள்.",
    roleDriver4: "நிறுவனம் அழைத்தால் போன் அல்லது WhatsApp இல் பேசுங்கள்.",
    roleDriver5: "காகிதங்கள் அனுப்பி, லோடை வாங்கி, பயணம் தொடங்குங்கள்.",
    oneLine: "ஒரே ஆப். நூற்றுக்கணக்கான WhatsApp குழுக்கள் இல்லை. அனைவருக்கும் அதே நிறுவு பொத்தான்.",
    supportTitle: "ஆப் உதவி",
    priceDt: "விலை",
    priceDd: "7 நாள் இலவசம், பிறகு 1 மாத அன்லிமிடெட்டுக்கு ₹250",
    payDt: "கட்டணம்",
    payDd: "Razorpay — UPI, டெபிட்/கிரெடிட் கார்டு, நெட் பேங்கிங்",
    safetyDt: "பாதுகாப்பு",
    safetyDd: "Verified Trucks அதிகாரப்பூர்வ கோப்பு. உதவி: help@verifiedtrucks.com",
    langsDt: "ஆப் மொழிகள்",
    langsDd: "ஆங்கிலம், இந்தி, கன்னடம், தெலுங்கு, தமிழ், மராத்தி",
    offeredDt: "வழங்குபவர்",
    offeredDd: "Verified Trucks",
    sizeDt: "அளவு",
    sizeDd: "இந்த இணையதள Android APK",
    contactDt: "தொடர்பு",
    howTitle: "எப்படி நிறுவுவது",
    how1: "இந்தப் பக்கத்தில் <strong>நிறுவு</strong> அழுத்தவும். Load Market கோப்பு (சுமார் 26 MB) Downloads இல் சேமிக்கும்.",
    how2: "பதிவிறக்க பட்டி, Chrome Downloads அல்லது Files ஆப்பில் கோப்பைத் திறக்கவும்.",
    how3: "Android “Install unknown apps?” என்றால் <strong>Settings</strong> அழுத்தி இந்த நிறுவலுக்கு மட்டும் Chrome (அல்லது Files) அனுமதிக்கவும். திரும்பி மீண்டும் நிறுவு அழுத்தவும்.",
    how4: "Load Market திறக்கவும். 7 நாள் இலவச முயற்சி பயன்படுத்தவும். பிறகு ஆப்பில் Razorpay மூலம் 1 மாதத்திற்கு ₹250 செலுத்தவும்.",
    blockTitle: "போன் நிறுவலைத் தடுத்தால்",
    blockChrome: "<strong>Chrome கோப்பு தீங்கு என்றால்:</strong> எச்சரிக்கை மெனு → <strong>Download anyway</strong>. இது verifiedtrucks.com கோப்பு, தெரியாத லிங்க் அல்ல.",
    blockUnknown: "<strong>“பாதுகாப்புக்காக அறியாத ஆப் நிறுவ முடியாது”:</strong> Settings → Apps → Chrome (அல்லது Files) → Install unknown apps → Allow. Load Market ஆன பிறகு இதை அணைக்கலாம்.",
    blockProtect: "<strong>Play Protect எச்சரிக்கை:</strong> எங்கள் தளத்தில் இருந்து எடுத்தால் <strong>More details</strong> → <strong>Install anyway</strong>. முழு போனின் Play Protect அணைக்க வேண்டாம்.",
    blockOem: "<strong>Samsung / Xiaomi கூடுதல் பாதுகாப்பு:</strong> Install unknown apps அல்லது Security இல் இந்த நிறுவலுக்கு மட்டும் அனுமதி.",
    blockFile: "<strong>கோப்பு திறக்கவில்லை:</strong> Files → Downloads → <code>Load-Market.apk</code> → Install.",
    notVirus: "Load Market வைரஸ் அல்ல. Play Store இல் இல்லாத ஆப்புக்கு Android இந்த திரைகளைக் காட்டும். நிறுவும் முன் இந்த தளத்தின் கோப்பை நாங்கள் பார்க்கிறோம்.",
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
    navApp: "अॅप डाउनलोड",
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
    lmTitle: "Load Market — लोड, बिड आणि ट्रकसाठी Android अॅप",
    metaLine: "कंपनी, ट्रान्सपोर्टर, ड्रायव्हर आणि ट्रक मालकांसाठी",
    officialBadge: "अधिकृत Android अॅप",
    inAppLangs: "Load Market अॅप इंग्रजी, हिंदी, कन्नड, तेलुगू, तमिळ आणि मराठीत उपलब्ध आहे.",
    pageLangHint: "वेबसाइट भाषा",
    iconAlt: "Load Market अॅप आयकन, निळ्यावर पांढरे M",
    factsAria: "अॅप माहिती",
    statTrial: "मोफत ट्रायल",
    statPass: "1 महिना पास",
    statIndia: "कोणतेही ठिकाण",
    statFilter: "साइज फिल्टर",
    install: "इंस्टॉल करा",
    playStore: "Google Play",
    appStore: "App Store",
    apkNote: "Android फाइल अजून या पानावर नाही. पॅकेज आल्यावर इंस्टॉल डाउनलोड सुरू करेल.",
    trial: "7 दिवस मोफत. नंतर 1 महिन्यासाठी ₹250. Razorpay ने पेमेंट (UPI, कार्ड, नेट बँकिंग).",
    safe: "या पानावरून इंस्टॉल करणे सुरक्षित आहे. ही Verified Trucks ची अधिकृत Load Market फाइल आहे. WhatsApp ग्रुपमधून इंस्टॉल करू नका.",
    who: "हे अॅप कोणी इंस्टॉल करावे?",
    rolesAria: "अॅप कोणासाठी",
    roleProKicker: "माल हलवायचा असल्यास",
    roleProTitle: "कंपनी मालक आणि ट्रान्सपोर्टर",
    rolePro1: "लोड पोस्ट करा: कुठून, कुठपर्यंत, साइज, ओपन किंवा क्लोज्ड बॉडी.",
    rolePro2: "प्रत्येक बिड आणि किंमत पहा.",
    rolePro3: "सर्व बिडर्सना कॉल करा. हवे असल्यास WhatsApp वर बोला.",
    rolePro4: "व्यक्ती आणि कागदपत्रे तपासा.",
    rolePro5: "विश्वास वाटेल ती बिड स्वीकारा आणि लोड द्या.",
    roleDriverKicker: "तुमच्याकडे ट्रक असल्यास",
    roleDriverTitle: "ड्रायव्हर आणि वाहन मालक",
    roleDriver1: "Find loads उघडा.",
    roleDriver2: "ठिकाण, फूट साइज, ओपन किंवा क्लोज्ड बॉडीने फिल्टर करा.",
    roleDriver3: "तुमच्या वाहनाला बसणाऱ्या लोडवर बिड करा.",
    roleDriver4: "कंपनी कॉल केली तर फोन किंवा WhatsApp वर बोला.",
    roleDriver5: "कागद पाठवा, लोड घ्या, ट्रिप सुरू करा.",
    oneLine: "एक अॅप. शेकडो WhatsApp ग्रुप नाहीत. सर्वांसाठी तोच इंस्टॉल बटण.",
    supportTitle: "अॅप सपोर्ट",
    priceDt: "किंमत",
    priceDd: "7 दिवस मोफत, नंतर 1 महिना अनलिमिटेडसाठी ₹250",
    payDt: "पेमेंट",
    payDd: "Razorpay — UPI, डेबिट/क्रेडिट कार्ड, नेट बँकिंग",
    safetyDt: "सुरक्षा",
    safetyDd: "Verified Trucks ची अधिकृत फाइल. मदत: help@verifiedtrucks.com",
    langsDt: "अॅप भाषा",
    langsDd: "इंग्रजी, हिंदी, कन्नड, तेलुगू, तमिळ, मराठी",
    offeredDt: "द्वारे",
    offeredDd: "Verified Trucks",
    sizeDt: "साइज",
    sizeDd: "या वेबसाइटवरील Android APK",
    contactDt: "संपर्क",
    howTitle: "इंस्टॉल कसे करावे",
    how1: "या पानावर <strong>इंस्टॉल करा</strong> दाबा. Load Market फाइल (सुमारे 26 MB) Downloads मध्ये सेव्ह होईल.",
    how2: "डाउनलोड बार, Chrome Downloads किंवा Files अॅपमधून फाइल उघडा.",
    how3: "Android “Install unknown apps?” विचारल्यास <strong>Settings</strong> दाबा आणि फक्त या इंस्टॉलसाठी Chrome (किंवा Files) ला परवानगी द्या. परत येऊन पुन्हा इंस्टॉल दाबा.",
    how4: "Load Market उघडा. 7 दिवसांचा मोफत ट्रायल वापरा. नंतर अॅपमध्ये Razorpay ने 1 महिन्यासाठी ₹250 द्या.",
    blockTitle: "फोन इंस्टॉल थांबवला तर",
    blockChrome: "<strong>Chrome फाइल हानिकारक म्हणाल्यास:</strong> त्या इशारा मेनूवर → <strong>Download anyway</strong>. ही फाइल verifiedtrucks.com ची आहे, अनोळखी लिंकची नाही.",
    blockUnknown: "<strong>“सुरक्षेसाठी अज्ञात अॅप इंस्टॉल होणार नाही”:</strong> Settings → Apps → Chrome (किंवा Files) → Install unknown apps → Allow. Load Market झाल्यावर हे बंद करू शकता.",
    blockProtect: "<strong>Play Protect इशारा:</strong> आमच्या साइटवरून घेतले असेल तर <strong>More details</strong> → <strong>Install anyway</strong>. संपूर्ण फोनचे Play Protect बंद करू नका.",
    blockOem: "<strong>Samsung / Xiaomi अतिरिक्त सुरक्षा:</strong> Install unknown apps किंवा Security मध्ये फक्त या इंस्टॉलला परवानगी द्या.",
    blockFile: "<strong>फाइल उघडत नसेल:</strong> Files → Downloads → <code>Load-Market.apk</code> → Install.",
    notVirus: "Load Market व्हायरस नाही. Play Store वर नसलेल्या अॅपसाठी Android हे स्क्रीन दाखवतो. इंस्टॉलपूर्वी आम्ही या वेबसाइटची फाइल तपतो.",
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
  current = STRINGS[lang] ? lang : "en";
  document.documentElement.lang = current;
  document.documentElement.dataset.lang = current;
  try {
    localStorage.setItem(STORAGE_KEY, current);
  } catch {
    /* ignore */
  }
  document.querySelectorAll("[data-i18n]").forEach((el) => fill(el, el.getAttribute("data-i18n"), false));
  document.querySelectorAll("[data-i18n-html]").forEach((el) => fill(el, el.getAttribute("data-i18n-html"), true));
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
  });
  document.querySelectorAll("[data-i18n-alt]").forEach((el) => {
    el.setAttribute("alt", t(el.getAttribute("data-i18n-alt")));
  });
  if (document.body?.classList.contains("play-body")) document.title = t("lmTitle");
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
