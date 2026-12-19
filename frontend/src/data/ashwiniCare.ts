/**
 * AYUSH-aligned Winter Care ("Ashwini Care Method" — Hemanta & Shishira Ritucharya)
 * and Yoga / Pranayama library with respiratory & senior safety guidance.
 *
 * Educational wellness reference only; never replaces prescribed medical care.
 */

export interface AshwiniCarePillar {
  id: string
  category: 'aahara' | 'vihara' | 'rasayana'
  titleEn: string
  titleHi: string
  detailEn: string
  detailHi: string
  cautionEn?: string
  cautionHi?: string
}

export const ASHWINI_CARE_PILLARS: AshwiniCarePillar[] = [
  {
    id: 'ac-tastes',
    category: 'aahara',
    titleEn: 'Pacify Vata with warming tastes',
    titleHi: 'गर्म व पोषक स्वादों से वात शांत रखें',
    detailEn:
      'In Hemanta & Shishira Ritu (mid-Nov to mid-Mar), digestive fire (Agni) peaks. Favor naturally sweet, sour, and lightly salty cooked warm meals — khichdi, wheat/millet rotis, and seasonal soups.',
    detailHi:
      'हेमंत व शिशिर ऋतु (मध्य नवम्बर से मध्य मार्च) में जठराग्नि प्रबल होती है। गर्म पका हुआ भोजन — खिचड़ी, गेहूँ/बाजरा रोटी व सूप लें।',
  },
  {
    id: 'ac-fats',
    category: 'aahara',
    titleEn: 'Ghee, sesame, nuts & dates',
    titleHi: 'घी, तिल, मेवे और खजूर',
    detailEn:
      'Moderate pure cow ghee, warm milk, sesame seeds (til), soaked almonds, walnuts, and dates provide sustained winter energy and internal lubrication (Snigdha).',
    detailHi:
      'शुद्ध गाय का घी (संतुलित मात्रा में), गर्म दूध, तिल, भीगे बादाम, अखरोट व खजूर शरीर को भीतर से गर्म और स्निग्ध रखते हैं।',
    cautionEn: 'For diabetes or high LDL: limit jaggery/dates and keep ghee measured.',
    cautionHi: 'शुगर या बढ़े हुए LDL में गुड़/खजूर व घी सीमित रखें।',
  },
  {
    id: 'ac-spices',
    category: 'aahara',
    titleEn: 'Warming kitchen spices & lukewarm water',
    titleHi: 'गर्म मसाले और गुनगुना पानी',
    detailEn:
      'Cook with fresh ginger, black pepper, cinnamon, turmeric, and garlic. Sip lukewarm water throughout the day; avoid iced drinks, cold salads, and heavy late fasting.',
    detailHi:
      'अदरक, काली मिर्च, दालचीनी, हल्दी व लहसुन का प्रयोग करें। दिनभर गुनगुना पानी पिएँ; ठंडे पेय और कच्चे सलाद से बचें।',
  },
  {
    id: 'ac-abhyanga',
    category: 'vihara',
    titleEn: 'Abhyanga (Warm oil massage)',
    titleHi: 'अभ्यंग (गर्म तेल मालिश)',
    detailEn:
      'Gentle daily self-massage with warm sesame oil (Til Taila) or Mahanarayan Taila before a lukewarm bath helps skin barrier, joint stiffness, and circulation.',
    detailHi:
      'स्नान से पहले हल्के गर्म तिल या महानारायण तेल से मालिश त्वचा की नमी, जोड़ों की जकड़न और रक्त संचार में मदद करती है।',
    cautionEn: 'Elders: avoid slippery bathroom floors immediately after oiling.',
    cautionHi: 'बुज़ुर्ग: तेल मालिश के बाद बाथरूम में फिसलन से विशेष सावधानी रखें।',
  },
  {
    id: 'ac-sun',
    category: 'vihara',
    titleEn: 'Atapa-sevana & layered protection',
    titleHi: 'आतप-सेवन (धूप) व गर्म परतें',
    detailEn:
      'Enjoy mild midday sun (11 AM – 2 PM) for warmth and Vitamin D. Protect head, ears, chest, and feet with breathable thermal layers against cold morning winds.',
    detailHi:
      'विटामिन D व गर्मी के लिए दोपहर 11–2 बजे हल्की धूप लें। सुबह की ठंडी हवा से सिर, कान, छाती और पैरों को ढँककर रखें।',
  },
  {
    id: 'ac-chyawan',
    category: 'rasayana',
    titleEn: 'Chyawanprash & Tulsi-Ginger Kadha',
    titleHi: 'च्यवनप्राश और तुलसी-अदरक काढ़ा',
    detailEn:
      'Traditional winter Rasayana supports upper respiratory resilience. Pair with warm tulsi, ginger, and black pepper herbal tea after cool outdoor exposure.',
    detailHi:
      'पारंपरिक रसायन श्वसन प्रतिरोधक क्षमता में सहायक है। ठंड में बाहर से आने पर तुलसी-अदरक-काली मिर्च का हल्का काढ़ा लें।',
    cautionEn: 'Diabetics should choose sugar-free variants or consult a physician.',
    cautionHi: 'शुगर रोगी बिना चीनी वाला विकल्प चुनें या डॉक्टर से परामर्श लें।',
  },
  {
    id: 'ac-sandhi',
    category: 'rasayana',
    titleEn: 'Ritu Sandhi (Gradual transition)',
    titleHi: 'ऋतु संधि (धीरे-धीरे बदलाव)',
    detailEn:
      'AYUSH Ritucharya advises shifting diets and routines gradually across seasonal transitions rather than abruptly, reducing heavy foods as damp late-winter Kapha builds.',
    detailHi:
      'ऋतु बदलने पर खानपान व दिनचर्या में अचानक नहीं, बल्कि धीरे-धीरे परिवर्तन करें ताकि कफ व सर्दी-जुकाम का संतुलन बना रहे।',
  },
]

export interface YogaPractice {
  id: string
  type: 'pranayama' | 'asana'
  nameEn: string
  nameHi: string
  duration: string
  safeForSeniors: boolean
  respiratoryFocus: boolean
  benefitsEn: string
  benefitsHi: string
  stepsEn: string[]
  stepsHi: string[]
  cautionEn: string
  cautionHi: string
}

export const WINTER_YOGA_LIBRARY: YogaPractice[] = [
  {
    id: 'yg-nadi',
    type: 'pranayama',
    nameEn: 'Nadi Shodhana (Alternate Nostril)',
    nameHi: 'नाड़ी शोधन प्राणायाम',
    duration: '5–8 min',
    safeForSeniors: true,
    respiratoryFocus: true,
    benefitsEn: 'Balances airflow, warms incoming winter air via the nose, calms bronchial tension.',
    benefitsHi: 'दोनों नासिकाओं का प्रवाह संतुलित करता है और ठंडी हवा को गर्म करके फेफड़ों तक पहुँचाता है।',
    stepsEn: [
      'Sit upright in a warm, dust-free room (chair or mat).',
      'Close right nostril with thumb; inhale gently through left for 4 seconds.',
      'Close left nostril with ring finger; exhale smoothly through right for 4–6 seconds.',
      'Inhale through right, then exhale through left to finish 1 round.',
    ],
    stepsHi: [
      'गर्म, शांत कमरे में रीढ़ सीधी करके बैठें (कुर्सी या चटाई पर)।',
      'दाईं नाक अंगूठे से बंद करें; बाईं से 4 सेकंड धीमी साँस लें।',
      'बाईं नाक अनामिका से बंद करें; दाईं से 4–6 सेकंड में छोड़ें।',
      'दाईं से साँस लेकर बाईं से छोड़ें — यह एक चक्र है।',
    ],
    cautionEn: 'Skip breath retention (Kumbhaka) if you have asthma, heart issues, or high BP.',
    cautionHi: 'अस्थमा, हृदय रोग या उच्च BP में साँस रोकना (कुंभक) न करें।',
  },
  {
    id: 'yg-bhramari',
    type: 'pranayama',
    nameEn: 'Bhramari (Bee Humming Breath)',
    nameHi: 'भ्रामरी प्राणायाम',
    duration: '3–5 min',
    safeForSeniors: true,
    respiratoryFocus: true,
    benefitsEn: 'Gentle humming increases nasal nitric oxide, soothing congested sinuses & chest stress.',
    benefitsHi: 'धीमी गुंजन से नाक व गले में आराम मिलता है और मानसिक तनाव कम होता है।',
    stepsEn: [
      'Inhale slowly and comfortably through both nostrils.',
      'Keep lips gently closed and exhale making a soft, steady humming sound.',
      'Feel the vibration around the nose and forehead; repeat 6–10 times.',
    ],
    stepsHi: [
      'दोनों नासिकाओं से आराम से गहरी साँस अंदर लें।',
      'होंठ बंद रखकर भौंरे की तरह हल्की गुंजन करते हुए साँस छोड़ें।',
      '6 से 10 बार दोहराएँ; बीच में सामान्य साँस लें।',
    ],
    cautionEn: 'Stop immediately if dizzy or short of breath.',
    cautionHi: 'चक्कर या साँस फूलने पर तुरंत रुकें।',
  },
  {
    id: 'yg-anulom',
    type: 'pranayama',
    nameEn: 'Anulom Vilom (Gentle, No Retention)',
    nameHi: 'अनुलोम-विलोम (बिना रोके)',
    duration: '5–10 min',
    safeForSeniors: true,
    respiratoryFocus: true,
    benefitsEn: 'Clears mild winter nasal stuffiness and supports steady breathing rhythm.',
    benefitsHi: 'हल्की जकड़न कम करता है और नियमित श्वसन लय बनाए रखता है।',
    stepsEn: [
      'Inhale gently through left nostril without forcing.',
      'Switch smoothly and exhale slowly through right nostril.',
      'Keep shoulders relaxed and keep rescue inhaler nearby if asthmatic.',
    ],
    stepsHi: [
      'बिना ज़ोर लगाए बाईं नाक से साँस लें।',
      'धीरे से दाईं नाक से पूरी साँस छोड़ें।',
      'कंधे ढीले रखें और अस्थमा होने पर इन्हेलर पास रखें।',
    ],
    cautionEn: 'Avoid forceful practices like intense Kapalabhati/Bhastrika during asthma flares or severe cold.',
    cautionHi: 'अस्थमा बढ़ने या अत्यधिक ठंड में तेज़ कपालभाति/भस्त्रिका से बचें।',
  },
  {
    id: 'yg-sukhasana',
    type: 'asana',
    nameEn: 'Sukhasana Deep Chest Expansion',
    nameHi: 'सुखासन गहरा श्वसन',
    duration: '4 min',
    safeForSeniors: true,
    respiratoryFocus: true,
    benefitsEn: 'Counters hunched shivering posture and encourages full diaphragmatic breathing.',
    benefitsHi: 'ठंड से सिकुड़े कंधों को खोलकर फेफड़ों का पूरा विस्तार करता है।',
    stepsEn: [
      'Sit cross-legged or comfortably in a firm chair with feet flat.',
      'Roll shoulders gently back, place one hand on chest and one on belly.',
      'Inhale smoothly so belly rises; exhale slowly dropping shoulders.',
    ],
    stepsHi: [
      'चटाई पर या कुर्सी पर आराम से बैठें।',
      'कंधे पीछे घुमाएँ; एक हाथ छाती पर और एक पेट पर रखें।',
      'साँस अंदर लेते समय पेट को हल्का फूलने दें और धीरे-धीरे छोड़ें।',
    ],
    cautionEn: 'Use cushion support under knees or practice seated on a chair for arthritis.',
    cautionHi: 'गठिया/जोड़ों के दर्द में कुर्सी पर बैठकर अभ्यास करें।',
  },
  {
    id: 'yg-bhujanga',
    type: 'asana',
    nameEn: 'Gentle Bhujangasana (Baby Cobra)',
    nameHi: 'सरल भुजंगासन',
    duration: '2–3 min',
    safeForSeniors: false,
    respiratoryFocus: true,
    benefitsEn: 'Expands anterior chest wall and strengthens back muscles for deeper lung capacity.',
    benefitsHi: 'छाती को खोलता है और पीठ की मांसपेशियों को मजबूत करता है।',
    stepsEn: [
      'Lie comfortably on a warm mat on your stomach with hands beneath shoulders.',
      'Inhale and gently lift chest a few inches using back strength (no strain).',
      'Hold 2–3 easy breaths, lower slowly, and rest.',
    ],
    stepsHi: [
      'गर्म चटाई पर पेट के बल लेटें और हथेलियाँ कंधों के नीचे रखें।',
      'साँस लेते हुए छाती को हल्का ऊपर उठाएँ (कमर पर ज़ोर न डालें)।',
      '2–3 सामान्य साँस तक रुकें और धीरे नीचे आएँ।',
    ],
    cautionEn: 'Avoid after recent abdominal surgery, severe back pain, or hernia; seniors may do seated chest openers instead.',
    cautionHi: 'कमर दर्द, हर्निया या हाल की सर्जरी में न करें; बुज़ुर्ग कुर्सी पर बैठकर छाती खोलने वाला व्यायाम करें।',
  },
  {
    id: 'yg-matsya',
    type: 'asana',
    nameEn: 'Supported Matsyasana (Bolster Fish)',
    nameHi: 'सहारा सहित मत्स्यासन',
    duration: '2–3 min',
    safeForSeniors: true,
    respiratoryFocus: true,
    benefitsEn: 'Opens upper chest passively to ease tightness without exertion.',
    benefitsHi: 'बिना श्रम के ऊपरी छाती को आराम से खोलकर श्वास सहज बनाता है।',
    stepsEn: [
      'Place a folded blanket or bolster lengthwise under your upper back.',
      'Lie back with head fully supported and arms resting open at sides.',
      'Breathe slowly through the nose for 8–10 gentle breaths.',
    ],
    stepsHi: [
      'ऊपरी पीठ के नीचे मोटा कंबल या तकिया लंबाई में रखें।',
      'सिर को सहारा देते हुए आराम से लेटें और बाँहें बाहर फैलाएँ।',
      'नाक से 8–10 धीमी और गहरी साँसें लें।',
    ],
    cautionEn: 'Keep neck fully supported on a pillow if you have cervical spondylosis.',
    cautionHi: 'सर्वाइकल की समस्या में गर्दन के नीचे पूरा तकिया अवश्य रखें।',
  },
]

export const WINTER_ESSENTIALS = [
  { name: 'Digital Thermometer', nameHi: 'डिजिटल थर्मामीटर', tag: 'Vitals', tagHi: 'वाइटल्स' },
  { name: 'Pulse Oximeter (SpO2)', nameHi: 'पल्स ऑक्सीमीटर (SpO₂)', tag: 'Respiratory', tagHi: 'श्वसन' },
  { name: 'N95 Respirator Masks', nameHi: 'N95 रेस्पिरेटर मास्क', tag: 'Smog / AQI', tagHi: 'स्मॉग / AQI' },
  { name: 'Cool Mist Humidifier / Steam Vaporizer', nameHi: 'ह्यूमिडिफायर / स्टीम वेपोराइज़र', tag: 'Airway', tagHi: 'वायुमार्ग' },
  { name: 'Sugar-Free Chyawanprash', nameHi: 'शुगर-फ्री च्यवनप्राश', tag: 'Ayurveda', tagHi: 'आयुर्वेद' },
  { name: 'Til (Sesame) Massage Oil', nameHi: 'तिल मालिश तेल', tag: 'Abhyanga', tagHi: 'अभ्यंग' },
  { name: 'Heating Pad (Washable Cover)', nameHi: 'हीटिंग पैड (धोने योग्य कवर)', tag: 'Joints / Senior', tagHi: 'जोड़ / बुज़ुर्ग' },
  { name: 'Pet Winter Coat & Paw Balm', nameHi: 'पालतू विंटर कोट व पॉ बाम', tag: 'Pet care', tagHi: 'पालतू देखभाल' },
]

export const HYPOTHERMIA_STAGES = {
  human: [
    {
      stage: 'Mild (32–35°C / 90–95°F)',
      stageHi: 'हल्का हाइपोथर्मिया (32–35°C / 90–95°F)',
      signs: 'Constant shivering, slurred speech, cold pale hands/feet, fatigue.',
      signsHi: 'लगातार कंपकंपी, बोलने में लड़खड़ाहट, ठंडे पीले हाथ-पैर, थकान।',
      action: 'Move indoors, replace damp clothes, layer dry blankets, give warm sweet drinks if awake.',
      actionHi: 'तुरंत अंदर ले आएँ, गीले कपड़े बदलें, सूखे कंबल ओढ़ाएँ और होश में होने पर गुनगुना पेय दें।',
    },
    {
      stage: 'Moderate / Severe (< 32°C / < 90°F)',
      stageHi: 'मध्यम / गंभीर (< 32°C / < 90°F)',
      signs: 'Shivering stops, confusion, drowsiness, weak/slow pulse, shallow breathing.',
      signsHi: 'कंपकंपी बंद होना, भ्रम, अत्यधिक नींद, धीमी नाड़ी और उथली साँस।',
      action: 'EMERGENCY — call ambulance immediately (108/112). Warm torso gently; do NOT rub limbs or apply direct scalding heat.',
      actionHi: 'आपातकाल — तुरंत एम्बुलेंस (108/112) बुलाएँ। धड़ को धीरे-धीरे गर्म रखें; हाथ-पैर रगड़ें नहीं और सीधी तेज़ गर्मी न लगाएँ।',
    },
  ],
  pet: [
    {
      stage: 'Mild (35–37°C / 95–98°F)',
      stageHi: 'हल्का हाइपोथर्मिया (35–37°C / 95–98°F)',
      signs: 'Heavy shivering, hunched posture, sluggishness, cold ears/paws.',
      signsHi: 'तेज़ कंपकंपी, सिकुड़कर बैठना, सुस्ती, ठंडे कान और पंजे।',
      action: 'Bring indoors immediately, dry completely, wrap in warm dry blankets.',
      actionHi: 'तुरंत अंदर लाएँ, अच्छी तरह सुखाएँ और गर्म सूखे कंबल में लपेटें।',
    },
    {
      stage: 'Moderate / Severe (< 35°C / < 95°F)',
      stageHi: 'मध्यम / गंभीर (< 35°C / < 95°F)',
      signs: 'Shivering stops, wobbling, pale/blue gums, slow breathing, open-mouth breathing (cats).',
      signsHi: 'कंपकंपी रुकना, लड़खड़ाना, पीले/नीले मसूड़े, धीमी साँस या बिल्ली का मुँह खोलकर साँस लेना।',
      action: 'EMERGENCY VET — wrap towel-covered warm bottle on torso ONLY (never bare heating pads or hot hairdryers) and rush to vet.',
      actionHi: 'आपातकालीन पशु चिकित्सक — तौलिए में लिपटी गुनगुनी बोतल केवल धड़ पर रखें (सीधे हीटिंग पैड या हेयरड्रायर न लगाएँ) और तुरंत डॉक्टर के पास ले जाएँ।',
    },
  ],
}
