import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const LANGUAGE_KEY = 'healthcare_language';

const translations = {
  hi: {
    Dashboard: 'डैशबोर्ड',
    Profile: 'प्रोफाइल',
    Doctors: 'डॉक्टर',
    Appointments: 'अपॉइंटमेंट',
    Reports: 'रिपोर्ट',
    Notifications: 'सूचनाएं',
    Chat: 'चैट',
    Meetings: 'मीटिंग',
    Reviews: 'समीक्षाएं',
    'Care operations': 'केयर ऑपरेशंस',
    PATIENT: 'मरीज',
    DOCTOR: 'डॉक्टर',
    ADMIN: 'एडमिन',
    APPOINTMENT: 'अपॉइंटमेंट',
    CHAT: 'चैट',
    ALERT: 'अलर्ट',
    SYSTEM: 'सिस्टम',
    REQUESTED: 'अनुरोधित',
    BOOKED: 'फिक्स',
    CANCELLED: 'रद्द',
    COMPLETED: 'पूर्ण',
    SCHEDULED: 'निर्धारित',
    ONGOING: 'चल रहा है',
    Logout: 'लॉग आउट',
    Login: 'लॉगिन',
    Register: 'रजिस्टर',
    Name: 'नाम',
    Email: 'ईमेल',
    Password: 'पासवर्ड',
    Role: 'भूमिका',
    Patient: 'मरीज',
    Doctor: 'डॉक्टर',
    Admin: 'एडमिन',
    'Healthcare Platform': 'हेल्थकेयर प्लेटफॉर्म',
    'Patient reporting, doctor appointments, outbreak alerts, chat, and video meetings in one working frontend.':
      'मरीज रिपोर्टिंग, डॉक्टर अपॉइंटमेंट, आउटब्रेक अलर्ट, चैट और वीडियो मीटिंग एक ही फ्रंटएंड में।',
    Schedule: 'शेड्यूल',
    'No appointments yet': 'अभी कोई अपॉइंटमेंट नहीं',
    'Appointment cancelled': 'अपॉइंटमेंट रद्द हो गया',
    'Consultancy marked completed': 'कंसल्टेंसी पूरी मार्क की गई',
    'Appointment accepted': 'अपॉइंटमेंट स्वीकार किया गया',
    'Appointment request rejected': 'अपॉइंटमेंट अनुरोध अस्वीकार किया गया',
    'Accept request': 'अनुरोध स्वीकार करें',
    'Reject request': 'अनुरोध अस्वीकार करें',
    'Mark completed': 'पूरा मार्क करें',
    'Cancel appointment': 'अपॉइंटमेंट रद्द करें',
    Cancel: 'रद्द करें',
    'Find care providers': 'केयर प्रोवाइडर खोजें',
    Specialization: 'विशेषज्ञता',
    City: 'शहर',
    'Appointment time': 'अपॉइंटमेंट समय',
    Search: 'खोजें',
    'Book appointment': 'अपॉइंटमेंट बुक करें',
    'Start chat': 'चैट शुरू करें',
    Follow: 'फॉलो करें',
    'Appointment request sent': 'अपॉइंटमेंट अनुरोध भेजा गया',
    'Select an appointment time first': 'पहले अपॉइंटमेंट समय चुनें',
    'No doctors found': 'कोई डॉक्टर नहीं मिला',
    'Doctor profile': 'डॉक्टर प्रोफाइल',
    'Patient profile': 'मरीज प्रोफाइल',
    'Experience in years': 'अनुभव वर्षों में',
    Bio: 'बायो',
    Age: 'उम्र',
    Gender: 'लिंग',
    Male: 'पुरुष',
    Female: 'महिला',
    Other: 'अन्य',
    'Blood group': 'ब्लड ग्रुप',
    Latitude: 'अक्षांश',
    Longitude: 'देशांतर',
    Load: 'लोड करें',
    Save: 'सेव करें',
    'Use current location': 'वर्तमान स्थान इस्तेमाल करें',
    'Fetching location...': 'स्थान प्राप्त हो रहा है...',
    'Current location added': 'वर्तमान स्थान जोड़ा गया',
    'Profile loaded': 'प्रोफाइल लोड हुई',
    'Profile saved': 'प्रोफाइल सेव हुई',
    'Submit symptoms': 'लक्षण जमा करें',
    Notes: 'नोट्स',
    'Feeling unwell': 'अस्वस्थ महसूस हो रहा है',
    'Submit report': 'रिपोर्ट जमा करें',
    'Report submitted': 'रिपोर्ट जमा हुई',
    Analytics: 'एनालिटिक्स',
    'Outbreak alerts': 'आउटब्रेक अलर्ट',
    Count: 'गिनती',
    'Threshold crossed': 'सीमा पार हुई',
    History: 'इतिहास',
    'Your reports': 'आपकी रिपोर्ट',
    'Consulted patient reports': 'कंसल्ट किए गए मरीजों की रिपोर्ट',
    'No outbreak alerts': 'कोई आउटब्रेक अलर्ट नहीं',
    'No reports yet': 'अभी कोई रिपोर्ट नहीं',
    'No reports from consulted patients': 'कंसल्ट किए गए मरीजों की कोई रिपोर्ट नहीं',
    Rooms: 'रूम',
    Messages: 'संदेश',
    Conversation: 'बातचीत',
    'Select a room': 'रूम चुनें',
    Message: 'संदेश',
    Send: 'भेजें',
    'No chat rooms. Create one from Doctors.': 'कोई चैट रूम नहीं। डॉक्टर पेज से बनाएं।',
    'No messages yet': 'अभी कोई संदेश नहीं',
    'Send the first message when the room is open.': 'रूम खुलने पर पहला संदेश भेजें।',
    'Create video call': 'वीडियो कॉल बनाएं',
    'Video call': 'वीडियो कॉल',
    'Choose a doctor': 'डॉक्टर चुनें',
    'Loading doctors...': 'डॉक्टर लोड हो रहे हैं...',
    'Scheduled time': 'निर्धारित समय',
    'Create meeting': 'मीटिंग बनाएं',
    'Meeting created': 'मीटिंग बन गई',
    'Your meetings': 'आपकी मीटिंग',
    'Start call': 'कॉल शुरू करें',
    'End call': 'कॉल समाप्त करें',
    'Mute microphone': 'माइक्रोफोन म्यूट करें',
    'Unmute microphone': 'माइक्रोफोन अनम्यूट करें',
    'Turn camera off': 'कैमरा बंद करें',
    'Turn camera on': 'कैमरा चालू करें',
    'No meetings yet': 'अभी कोई मीटिंग नहीं',
    'Call available only while the appointment is fixed.': 'कॉल केवल फिक्स अपॉइंटमेंट के दौरान उपलब्ध है।',
    Feedback: 'फीडबैक',
    'Review a doctor': 'डॉक्टर की समीक्षा करें',
    Rating: 'रेटिंग',
    Comment: 'टिप्पणी',
    Submit: 'जमा करें',
    'Load reviews': 'समीक्षाएं लोड करें',
    Following: 'फॉलोइंग',
    'Followed doctors': 'फॉलो किए गए डॉक्टर',
    Followed: 'फॉलो किया गया',
    'Request appointment': 'अपॉइंटमेंट अनुरोध करें',
    'Doctor reviews': 'डॉक्टर समीक्षाएं',
    'Search doctor': 'डॉक्टर खोजें',
    'Choose a doctor to load reviews': 'समीक्षाएं देखने के लिए डॉक्टर चुनें',
    'Choose a completed consultancy': 'पूरी हुई कंसल्टेंसी चुनें',
    'No completed consultancies pending review. Accepted appointments appear here after the doctor marks them completed.':
      'समीक्षा के लिए कोई पूरी हुई कंसल्टेंसी नहीं। डॉक्टर द्वारा पूरा मार्क करने के बाद अपॉइंटमेंट यहां दिखेगा।',
    'No reviews for this doctor yet': 'इस डॉक्टर के लिए अभी कोई समीक्षा नहीं',
    'No followed doctors yet': 'अभी कोई फॉलो किया गया डॉक्टर नहीं',
    Inbox: 'इनबॉक्स',
    Read: 'पढ़ा गया',
    Unread: 'अपठित',
    'Mark read': 'पढ़ा हुआ मार्क करें',
    'No notifications': 'कोई सूचना नहीं',
    'Incoming call': 'इनकमिंग कॉल',
    Accept: 'स्वीकार करें',
    Reject: 'अस्वीकार करें',
    'Call ended': 'कॉल समाप्त',
    Dismiss: 'हटाएं',
    'Loading data': 'डेटा लोड हो रहा है',
    'Rahul Patient': 'राहुल मरीज',
    'Priya Patient': 'प्रिया मरीज',
    'Aman Patient': 'अमन मरीज',
    'Admin User': 'एडमिन यूजर',
    'Local Admin': 'लोकल एडमिन',
    'Dr. Aditi Sharma': 'डॉ. अदिति शर्मा',
    'Dr. Neha Verma': 'डॉ. नेहा वर्मा',
    'Dr. Arjun Mehta': 'डॉ. अर्जुन मेहता',
    'Dr. Dr. Aditi Sharma': 'डॉ. अदिति शर्मा',
    'Dr. Dr. Neha Verma': 'डॉ. नेहा वर्मा',
    'Dr. Dr. Arjun Mehta': 'डॉ. अर्जुन मेहता',
    Cardiology: 'कार्डियोलॉजी',
    Dermatology: 'डर्मेटोलॉजी',
    Pediatrics: 'पीडियाट्रिक्स',
    Indore: 'इंदौर',
    Bhopal: 'भोपाल',
    fever: 'बुखार',
    cough: 'खांसी',
    headache: 'सिरदर्द',
    fatigue: 'थकान',
    'sore throat': 'गले में खराश',
    'body ache': 'शरीर दर्द',
    'sent you a message.': 'ने आपको संदेश भेजा।',
    'accepted your appointment for': 'ने आपका अपॉइंटमेंट स्वीकार किया',
    'rejected your appointment request for': 'ने आपका अपॉइंटमेंट अनुरोध अस्वीकार किया',
    'requested an appointment for': 'ने अपॉइंटमेंट का अनुरोध किया',
    'cancelled the appointment for': 'ने अपॉइंटमेंट रद्द किया',
    'Your appointment with': 'आपका अपॉइंटमेंट',
    'is marked completed.': 'पूर्ण मार्क किया गया है।',
    'is marked completed': 'पूर्ण मार्क किया गया है',
    'booked an appointment for': 'ने अपॉइंटमेंट बुक किया',
  },
};

const LanguageContext = createContext(null);

function translateText(text, language) {
  if (language === 'en') return text;
  return translations[language]?.[text] || text;
}

function translateValue(value, dictionary) {
  if (!value) return value;
  const trimmed = value.trim();
  if (dictionary[trimmed]) {
    return value.replace(trimmed, dictionary[trimmed]);
  }

  let nextValue = value;
  Object.entries(dictionary)
    .sort((a, b) => b[0].length - a[0].length)
    .forEach(([source, target]) => {
      nextValue = nextValue.split(source).join(target);
    });
  return nextValue;
}

function translateDom(language) {
  if (language === 'en') return;
  const dictionary = translations[language] || {};
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    node.nodeValue = translateValue(node.nodeValue, dictionary);
  });

  document.querySelectorAll('[placeholder], [title], [aria-label]').forEach((element) => {
    ['placeholder', 'title', 'aria-label'].forEach((attr) => {
      const value = element.getAttribute(attr);
      if (value) element.setAttribute(attr, translateValue(value, dictionary));
    });
  });
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem(LANGUAGE_KEY) || 'en');

  useEffect(() => {
    localStorage.setItem(LANGUAGE_KEY, language);
    document.documentElement.lang = language === 'hi' ? 'hi' : 'en';
    const translate = () => translateDom(language);
    translate();
    const observer = new MutationObserver(translate);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [language]);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t: (text) => translateText(text, language),
    }),
    [language],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return value;
}
