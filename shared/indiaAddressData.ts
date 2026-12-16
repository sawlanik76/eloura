export interface IndianStateInfo {
  name: string;
  code: string;
  type: 'State' | 'Union Territory';
  /** 2-digit or 3-digit PIN prefixes belonging to this state/UT */
  pinPrefixes: string[];
  cities: string[];
}

export const INDIA_STATES_AND_UTS: IndianStateInfo[] = [
  {
    name: 'Andhra Pradesh',
    code: 'AP',
    type: 'State',
    pinPrefixes: ['51', '52', '53'],
    cities: [
      'Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore', 'Kurnool', 'Tirupati',
      'Rajahmundry', 'Kakinada', 'Kadapa', 'Anantapur', 'Eluru', 'Ongole',
      'Vizianagaram', 'Srikakulam', 'Chittoor', 'Prakasam', 'East Godavari', 'West Godavari',
    ],
  },
  {
    name: 'Arunachal Pradesh',
    code: 'AR',
    type: 'State',
    pinPrefixes: ['790', '791', '792'],
    cities: [
      'Itanagar', 'Naharlagun', 'Tawang', 'Pasighat', 'Ziro', 'Bomdila',
      'Roing', 'Tezu', 'Along', 'Changlang', 'Dibang Valley', 'Lohit',
    ],
  },
  {
    name: 'Assam',
    code: 'AS',
    type: 'State',
    pinPrefixes: ['78'],
    cities: [
      'Guwahati', 'Silchar', 'Dibrugarh', 'Jorhat', 'Nagaon', 'Tinsukia',
      'Tezpur', 'Bongaigaon', 'Karimganj', 'Sivasagar', 'Goalpara', 'Barpeta',
      'Kamrup', 'Kamrup Metropolitan', 'Cachar', 'Sonitpur',
    ],
  },
  {
    name: 'Bihar',
    code: 'BR',
    type: 'State',
    pinPrefixes: ['80', '81', '82', '84', '85'],
    cities: [
      'Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur', 'Purnia', 'Darbhanga',
      'Bihar Sharif', 'Arrah', 'Begusarai', 'Katihar', 'Munger', 'Chhapra',
      'Saharsa', 'Sasaram', 'Hajipur', 'Siwan', 'Motihari', 'Nalanda', 'Vaishali',
    ],
  },
  {
    name: 'Chhattisgarh',
    code: 'CG',
    type: 'State',
    pinPrefixes: ['49'],
    cities: [
      'Raipur', 'Bhilai', 'Bilaspur', 'Korba', 'Durg', 'Rajnandgaon',
      'Raigarh', 'Jagdalpur', 'Ambikapur', 'Dhamtari', 'Mahasamund', 'Bastar',
    ],
  },
  {
    name: 'Goa',
    code: 'GA',
    type: 'State',
    pinPrefixes: ['403'],
    cities: ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa', 'Ponda', 'North Goa', 'South Goa'],
  },
  {
    name: 'Gujarat',
    code: 'GJ',
    type: 'State',
    pinPrefixes: ['36', '37', '38', '39'],
    cities: [
      'Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Bhavnagar', 'Jamnagar',
      'Junagadh', 'Gandhinagar', 'Anand', 'Navsari', 'Morbi', 'Bharuch',
      'Vapi', 'Mehsana', 'Porbandar', 'Kachchh', 'Kheda', 'Valsad', 'Panchmahal',
    ],
  },
  {
    name: 'Haryana',
    code: 'HR',
    type: 'State',
    pinPrefixes: ['12', '13'],
    cities: [
      'Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Karnal', 'Hisar',
      'Rohtak', 'Sonipat', 'Yamunanagar', 'Panchkula', 'Bhiwani', 'Sirsa',
      'Rewari', 'Kurukshetra', 'Jhajjar', 'Palwal', 'Kaithal',
    ],
  },
  {
    name: 'Himachal Pradesh',
    code: 'HP',
    type: 'State',
    pinPrefixes: ['17'],
    cities: [
      'Shimla', 'Manali', 'Dharamshala', 'Kullu', 'Mandi', 'Solan',
      'Kangra', 'Hamirpur', 'Una', 'Bilaspur', 'Chamba', 'Palampur',
      'Dalhousie', 'Kinnaur', 'Lahaul and Spiti', 'Sirmaur', 'Keylong',
    ],
  },
  {
    name: 'Jharkhand',
    code: 'JH',
    type: 'State',
    pinPrefixes: ['81', '82', '83'],
    cities: [
      'Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro Steel City', 'Deoghar', 'Hazaribagh',
      'Giridih', 'Ramgarh', 'Dumka', 'Chaibasa', 'Palamu', 'East Singhbhum',
    ],
  },
  {
    name: 'Karnataka',
    code: 'KA',
    type: 'State',
    pinPrefixes: ['56', '57', '58', '59'],
    cities: [
      'Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi', 'Dharwad', 'Belagavi',
      'Kalaburagi', 'Davanagere', 'Ballari', 'Vijayapura', 'Shivamogga', 'Tumakuru',
      'Udupi', 'Hassan', 'Mandya', 'Chikkamagaluru', 'Bengaluru Urban', 'Bengaluru Rural',
    ],
  },
  {
    name: 'Kerala',
    code: 'KL',
    type: 'State',
    pinPrefixes: ['67', '68', '69'],
    cities: [
      'Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Thrissur', 'Kollam', 'Alappuzha',
      'Palakkad', 'Kannur', 'Kottayam', 'Malappuram', 'Ernakulam', 'Idukki',
      'Kasaragod', 'Pathanamthitta', 'Wayanad',
    ],
  },
  {
    name: 'Madhya Pradesh',
    code: 'MP',
    type: 'State',
    pinPrefixes: ['45', '46', '47', '48'],
    cities: [
      'Indore', 'Bhopal', 'Jabalpur', 'Gwalior', 'Ujjain', 'Sagar',
      'Rewa', 'Satna', 'Ratlam', 'Dewas', 'Katni', 'Singrauli',
      'Chhindwara', 'Morena', 'Vidisha', 'Shivpuri', 'Khandwa',
    ],
  },
  {
    name: 'Maharashtra',
    code: 'MH',
    type: 'State',
    pinPrefixes: ['40', '41', '42', '43', '44'],
    cities: [
      'Mumbai', 'Mumbai Suburban', 'Pune', 'Nagpur', 'Thane', 'Nashik',
      'Chhatrapati Sambhajinagar', 'Aurangabad', 'Solapur', 'Kolhapur', 'Navi Mumbai',
      'Amravati', 'Sangli', 'Jalgaon', 'Akola', 'Latur', 'Ahmednagar', 'Satara', 'Raigad',
    ],
  },
  {
    name: 'Manipur',
    code: 'MN',
    type: 'State',
    pinPrefixes: ['795'],
    cities: ['Imphal', 'Imphal West', 'Imphal East', 'Thoubal', 'Bishnupur', 'Churachandpur', 'Ukhrul', 'Senapati'],
  },
  {
    name: 'Meghalaya',
    code: 'ML',
    type: 'State',
    pinPrefixes: ['793', '794'],
    cities: ['Shillong', 'Tura', 'Jowai', 'Nongpoh', 'East Khasi Hills', 'West Garo Hills'],
  },
  {
    name: 'Mizoram',
    code: 'MZ',
    type: 'State',
    pinPrefixes: ['796'],
    cities: ['Aizawl', 'Lunglei', 'Champhai', 'Kolasib', 'Serchhip', 'Siaha'],
  },
  {
    name: 'Nagaland',
    code: 'NL',
    type: 'State',
    pinPrefixes: ['797', '798'],
    cities: ['Kohima', 'Dimapur', 'Mokokchung', 'Tuensang', 'Wokha', 'Mon'],
  },
  {
    name: 'Odisha',
    code: 'OR',
    type: 'State',
    pinPrefixes: ['75', '76', '77'],
    cities: [
      'Bhubaneswar', 'Cuttack', 'Rourkela', 'Berhampur', 'Sambalpur', 'Puri',
      'Balasore', 'Bhadrak', 'Baripada', 'Jharsuguda', 'Khordha', 'Ganjam', 'Sundargarh',
    ],
  },
  {
    name: 'Punjab',
    code: 'PB',
    type: 'State',
    pinPrefixes: ['14', '15', '16'],
    cities: [
      'Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda', 'Mohali',
      'SAS Nagar', 'Hoshiarpur', 'Pathankot', 'Moga', 'Firozpur', 'Kapurthala',
      'Sangrur', 'Barnala', 'Gurdaspur', 'Rupnagar',
    ],
  },
  {
    name: 'Rajasthan',
    code: 'RJ',
    type: 'State',
    pinPrefixes: ['30', '31', '32', '33', '34'],
    cities: [
      'Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer', 'Bikaner',
      'Alwar', 'Bhilwara', 'Sikar', 'Bharatpur', 'Pali', 'Sri Ganganagar',
      'Jhunjhunu', 'Chittorgarh', 'Nagaur', 'Barmer', 'Jaisalmer',
    ],
  },
  {
    name: 'Sikkim',
    code: 'SK',
    type: 'State',
    pinPrefixes: ['737'],
    cities: ['Gangtok', 'Namchi', 'Gyalshing', 'Mangan', 'East Sikkim', 'South Sikkim'],
  },
  {
    name: 'Tamil Nadu',
    code: 'TN',
    type: 'State',
    pinPrefixes: ['60', '61', '62', '63', '64'],
    cities: [
      'Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli',
      'Erode', 'Vellore', 'Thoothukudi', 'Thanjavur', 'Dindigul', 'Tiruppur',
      'Kanchipuram', 'Nagercoil', 'Cuddalore', 'Hosur', 'Kanyakumari',
    ],
  },
  {
    name: 'Telangana',
    code: 'TS',
    type: 'State',
    pinPrefixes: ['50'],
    cities: [
      'Hyderabad', 'Warangal', 'Nizamabad', 'Karimnagar', 'Khammam', 'Ramagundam',
      'Mahbubnagar', 'Nalgonda', 'Adilabad', 'Rangareddy', 'Medchal-Malkajgiri', 'Secunderabad',
    ],
  },
  {
    name: 'Tripura',
    code: 'TR',
    type: 'State',
    pinPrefixes: ['799'],
    cities: ['Agartala', 'Udaipur', 'Dharmanagar', 'Kailashahar', 'West Tripura'],
  },
  {
    name: 'Uttar Pradesh',
    code: 'UP',
    type: 'State',
    pinPrefixes: ['20', '21', '22', '23', '24', '25', '26', '27', '28'],
    cities: [
      'Agra', 'Lucknow', 'Kanpur', 'Noida', 'Gautam Buddha Nagar', 'Ghaziabad',
      'Varanasi', 'Prayagraj', 'Meerut', 'Bareilly', 'Aligarh', 'Moradabad',
      'Gorakhpur', 'Mathura', 'Firozabad', 'Jhansi', 'Saharanpur', 'Ayodhya', 'Muzaffarnagar',
    ],
  },
  {
    name: 'Uttarakhand',
    code: 'UK',
    type: 'State',
    pinPrefixes: ['24', '26'],
    cities: [
      'Dehradun', 'Haridwar', 'Nainital', 'Haldwani', 'Rishikesh', 'Roorkee',
      'Rudrapur', 'Kashipur', 'Almora', 'Mussoorie', 'Tehri Garhwal', 'Pauri Garhwal',
      'Udham Singh Nagar', 'Chamoli', 'Pithoragarh',
    ],
  },
  {
    name: 'West Bengal',
    code: 'WB',
    type: 'State',
    pinPrefixes: ['70', '71', '72', '73', '74'],
    cities: [
      'Kolkata', 'Howrah', 'Siliguri', 'Durgapur', 'Asansol', 'Darjeeling',
      'Kharagpur', 'Haldia', 'Malda', 'Bardhaman', 'North 24 Parganas', 'South 24 Parganas',
      'Hooghly', 'Nadia', 'Murshidabad', 'Kalimpong',
    ],
  },
  // Union Territories (8)
  {
    name: 'Andaman and Nicobar Islands',
    code: 'AN',
    type: 'Union Territory',
    pinPrefixes: ['744'],
    cities: ['Port Blair', 'Sri Vijaya Puram', 'South Andaman', 'North and Middle Andaman', 'Nicobar', 'Car Nicobar', 'Campbell Bay'],
  },
  {
    name: 'Chandigarh',
    code: 'CH',
    type: 'Union Territory',
    pinPrefixes: ['160'],
    cities: ['Chandigarh', 'Manimajra'],
  },
  {
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    code: 'DN',
    type: 'Union Territory',
    pinPrefixes: ['396'],
    cities: ['Daman', 'Diu', 'Silvassa', 'Dadra and Nagar Haveli'],
  },
  {
    name: 'Delhi',
    code: 'DL',
    type: 'Union Territory',
    pinPrefixes: ['11'],
    cities: [
      'New Delhi', 'Central Delhi', 'South Delhi', 'North Delhi', 'East Delhi',
      'West Delhi', 'North West Delhi', 'South West Delhi', 'South East Delhi',
      'North East Delhi', 'Shahdara', 'Dwarka', 'Rohini',
    ],
  },
  {
    name: 'Jammu and Kashmir',
    code: 'JK',
    type: 'Union Territory',
    pinPrefixes: ['18', '19'],
    cities: [
      'Srinagar', 'Jammu', 'Anantnag', 'Baramulla', 'Udhampur', 'Kathua',
      'Pulwama', 'Budgam', 'Kupwara', 'Rajouri', 'Samba', 'Poonch',
    ],
  },
  {
    name: 'Ladakh',
    code: 'LA',
    type: 'Union Territory',
    pinPrefixes: ['194'],
    cities: ['Leh', 'Kargil', 'Nubra', 'Zanskar'],
  },
  {
    name: 'Lakshadweep',
    code: 'LD',
    type: 'Union Territory',
    pinPrefixes: ['682'],
    cities: ['Kavaratti', 'Agatti', 'Minicoy', 'Amini', 'Andrott', 'Lakshadweep'],
  },
  {
    name: 'Puducherry',
    code: 'PY',
    type: 'Union Territory',
    pinPrefixes: ['605', '609', '533', '673'],
    cities: ['Puducherry', 'Pondicherry', 'Karaikal', 'Yanam', 'Mahe'],
  },
];

const STATE_ALIASES: Record<string, string> = {
  'orissa': 'Odisha',
  'pondicherry': 'Puducherry',
  'jammu & kashmir': 'Jammu and Kashmir',
  'jammu and kashmir': 'Jammu and Kashmir',
  'nct of delhi': 'Delhi',
  'new delhi': 'Delhi',
  'delhi': 'Delhi',
  'andaman & nicobar islands': 'Andaman and Nicobar Islands',
  'andaman & nicobar': 'Andaman and Nicobar Islands',
  'andaman and nicobar': 'Andaman and Nicobar Islands',
  'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra & nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra and nagar haveli and daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'uttaranchal': 'Uttarakhand',
  'telengana': 'Telangana',
  'chattisgarh': 'Chhattisgarh',
};

export function normalizeIndianStateName(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (STATE_ALIASES[lower]) return STATE_ALIASES[lower];
  const exact = INDIA_STATES_AND_UTS.find((s) => s.name.toLowerCase() === lower);
  return exact ? exact.name : null;
}

export function isValidIndianPincodeFormat(pin: string): boolean {
  return /^[1-8][0-9]{5}$/.test(pin.trim());
}

export function getStateInfo(stateName: string): IndianStateInfo | undefined {
  const canonical = normalizeIndianStateName(stateName);
  if (!canonical) return undefined;
  return INDIA_STATES_AND_UTS.find((s) => s.name === canonical);
}

export function getCitiesForState(stateName: string, extraCity?: string): string[] {
  const info = getStateInfo(stateName);
  const base = info ? [...info.cities] : [];
  const trimmedExtra = extraCity?.trim();
  if (trimmedExtra && !base.some((c) => c.toLowerCase() === trimmedExtra.toLowerCase())) {
    return [trimmedExtra, ...base];
  }
  return base;
}

export function doesPincodeMatchStatePrefix(pincode: string, stateName: string): boolean {
  const cleanPin = pincode.trim();
  if (!isValidIndianPincodeFormat(cleanPin)) return false;
  const info = getStateInfo(stateName);
  if (!info) return false;
  const p2 = cleanPin.slice(0, 2);
  const p3 = cleanPin.slice(0, 3);
  // Special exclusions for overlapping 2-digit prefixes
  if (info.name === 'Maharashtra' && p3 === '403') return false; // 403 is Goa
  if (info.name === 'West Bengal' && p3 === '737') return false; // 737 is Sikkim
  if (info.name === 'West Bengal' && p3 === '744') return false; // 744 is Andaman & Nicobar
  return info.pinPrefixes.some((prefix) => (prefix.length === 3 ? p3 === prefix : p2 === prefix));
}

export function inferStatesForPincode(pincode: string): string[] {
  const cleanPin = pincode.trim();
  if (!isValidIndianPincodeFormat(cleanPin)) return [];
  return INDIA_STATES_AND_UTS.filter((s) => doesPincodeMatchStatePrefix(cleanPin, s.name)).map((s) => s.name);
}

export function validateStateCityPincodeCombination(params: {
  pincode: string;
  state: string;
  city: string;
  resolvedPostalState?: string | null;
  resolvedPostalDistrict?: string | null;
  resolvedLocalities?: string[];
}): { valid: boolean; reason?: string } {
  const pin = params.pincode.trim();
  if (!isValidIndianPincodeFormat(pin)) {
    return { valid: false, reason: 'Please enter a valid 6-digit Indian PIN code (starting 1–8).' };
  }

  const canonicalState = normalizeIndianStateName(params.state);
  if (!canonicalState) {
    return { valid: false, reason: 'Please select a valid Indian State or Union Territory.' };
  }

  const cityClean = params.city.trim();
  if (cityClean.length < 2) {
    return { valid: false, reason: 'Please select a valid City or District.' };
  }

  // If India Post lookup resolved an authoritative state for this PIN, enforce it
  if (params.resolvedPostalState) {
    const canonicalPostalState = normalizeIndianStateName(params.resolvedPostalState);
    if (canonicalPostalState && canonicalPostalState !== canonicalState) {
      return {
        valid: false,
        reason: `PIN code ${pin} belongs to ${canonicalPostalState}, not ${canonicalState}. Please select the matching State.`,
      };
    }
  } else if (!doesPincodeMatchStatePrefix(pin, canonicalState)) {
    const possible = inferStatesForPincode(pin);
    return {
      valid: false,
      reason:
        possible.length > 0
          ? `PIN code ${pin} does not match ${canonicalState} (expected ${possible.join(' or ')}).`
          : `PIN code ${pin} does not belong to ${canonicalState}.`,
    };
  }

  // Check city consistency: either in state's city directory or matches resolved district/post-office
  const stateInfo = getStateInfo(canonicalState)!;
  const cityLower = cityClean.toLowerCase();
  const inStateCities = stateInfo.cities.some((c) => c.toLowerCase() === cityLower);
  const matchesDistrict =
    Boolean(params.resolvedPostalDistrict) &&
    params.resolvedPostalDistrict!.trim().toLowerCase() === cityLower;
  const matchesLocality = Boolean(
    params.resolvedLocalities?.some((loc) => loc.toLowerCase() === cityLower)
  );

  // Also prevent entering a well-known city exclusively belonging to another state
  if (!matchesDistrict && !matchesLocality && !inStateCities) {
    const otherStateMatch = INDIA_STATES_AND_UTS.find(
      (s) => s.name !== canonicalState && s.cities.some((c) => c.toLowerCase() === cityLower)
    );
    if (otherStateMatch) {
      return {
        valid: false,
        reason: `${cityClean} is in ${otherStateMatch.name}, which does not match ${canonicalState} for PIN ${pin}.`,
      };
    }
  }

  return { valid: true };
}
