const normalize = (value) => (value || "").toString().toLowerCase().trim();

const hasKeyword = (text, keywords) => keywords.some((keyword) => text.includes(keyword));

const parseNumeric = (value) => {
  const match = `${value || ""}`.match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : 0;
};

const inferAxles = ({ text, explicitAxles, vehicleType, lengthFeet, isMotorhome, isTractor, isTrailer }) => {
  const explicit = parseNumeric(explicitAxles);
  if (explicit) return explicit;

  if (hasKeyword(text, ["tri axle", "tri-axle", "three axle", "tag axle"])) return 3;
  if (hasKeyword(text, ["tandem", "dual axle", "2 axle", "two axle"])) return 2;
  if (hasKeyword(text, ["single axle", "1 axle", "one axle"])) return 1;

  if (isTractor) return hasKeyword(text, ["single axle"]) ? 2 : 3;
  if (vehicleType === "semi-combination") return 5;
  if (isTrailer) return hasKeyword(text, ["single axle"]) ? 1 : 2;
  if (vehicleType === "diesel-pusher-rv") return lengthFeet >= 38 ? 3 : 2;
  if (isMotorhome) return lengthFeet >= 36 ? 3 : 2;
  if (["hd", "hd-rv", "md-rv", "md", "ld", "travel-trailer"].includes(vehicleType)) return 2;

  return 0;
};

const inferLengthHint = ({ vehicleType, text, lengthFeet, isMotorhome, isTrailer, isTractor }) => {
  if (lengthFeet) {
    return { label: `${lengthFeet} ft`, confidence: "High" };
  }

  if (vehicleType === "diesel-pusher-rv" || hasKeyword(text, ["diesel pusher"])) {
    return { label: "36-45 ft typical", confidence: "Medium" };
  }

  if (isMotorhome) {
    if (hasKeyword(text, ["class b", "camper van", "sprinter"])) {
      return { label: "19-24 ft typical", confidence: "Medium" };
    }

    if (hasKeyword(text, ["class c", "cutaway"])) {
      return { label: "24-32 ft typical", confidence: "Medium" };
    }

    return { label: "30-45 ft typical", confidence: "Low" };
  }

  if (isTrailer) {
    if (hasKeyword(text, ["53"])) return { label: "53 ft likely", confidence: "Medium" };
    return { label: "20-53 ft typical", confidence: "Low" };
  }

  if (isTractor) {
    return { label: "20-28 ft typical", confidence: "Low" };
  }

  return { label: "", confidence: "" };
};

const inferMotorhomeScenario = ({ subtype, detectedType, text }) => {
  if (detectedType === "diesel-pusher-rv" || hasKeyword(text, ["diesel pusher", "rear engine diesel", "rear diesel"])) {
    return {
      heightHint: "12.5-13.5 ft typical",
      scenarioTitle: "Diesel Pusher Watchouts",
      scenarioNotes: [
        "Rear engine coach",
        "Long rear overhang",
        "Extended reach underlift often required",
        "Low clearance risk on approach and departure angles",
        "Confirm tag axle / total axle count before dispatch"
      ]
    };
  }

  if (subtype === "Class A") {
    return {
      heightHint: "11.5-13 ft typical",
      scenarioTitle: "Class A Watchouts",
      scenarioNotes: [
        "Large body coach",
        "Check front overhang and tail swing",
        "Confirm overall height and axle count",
        "Verify loaded condition and storage compartments"
      ]
    };
  }

  if (subtype === "Class C") {
    return {
      heightHint: "10-12 ft typical",
      scenarioTitle: "Class C Watchouts",
      scenarioNotes: [
        "Cutaway-style motorhome",
        "Check rear overhang",
        "Usually easier to handle than Class A",
        "Confirm rooftop accessories before dispatch"
      ]
    };
  }

  if (subtype === "Class B") {
    return {
      heightHint: "8-10 ft typical",
      scenarioTitle: "Class B Watchouts",
      scenarioNotes: [
        "Van-based RV",
        "Usually lower overall height than larger coaches",
        "Confirm rooftop AC / rack / solar accessories",
        "May still require upgraded equipment if damaged or non-rolling"
      ]
    };
  }

  if (subtype === "Motorhome Chassis") {
    return {
      heightHint: "11.5-13.5 ft typical once completed",
      scenarioTitle: "Motorhome Chassis Watchouts",
      scenarioNotes: [
        "Incomplete motorhome chassis",
        "Final body configuration may change height and rear overhang",
        "Confirm completed coach type before final dispatch",
        "Verify whether unit is rear-engine"
      ]
    };
  }

  return {
    heightHint: "",
    scenarioTitle: "",
    scenarioNotes: []
  };
};

export function inferVehicleProfile(input = {}) {
  const vehicleType = input.vehicleType || input.detectedType || "";
  const manualMotorhomeClass = (input.motorhomeClass || "").toString().trim();
  const normalizedManualMotorhomeClass = manualMotorhomeClass.toUpperCase();

  const text = normalize(
    [
      input.make,
      input.model,
      input.body,
      input.fuel,
      input.cabType,
      input.driveType,
      input.trailerBodyType,
      input.unitDescription
    ].join(" ")
  );

  const lengthFeet = parseNumeric(input.length);
  const reasons = [];
  let category = "Unknown";
  let subtype = "Unknown";
  let configuration = "Unknown";
  let detectedType = vehicleType;
  let requiresExtendedReach = false;

  const hasMotorhomeChassisText = hasKeyword(text, [
    "motor home chassis",
    "motorhome chassis",
    "incomplete - motor home chassis",
    "incomplete motor home chassis",
    "incomplete motorhome chassis"
  ]);

  const isMotorhome =
    hasMotorhomeChassisText ||
    hasKeyword(text, ["motorhome", "motor home", "rv", "class a", "class b", "class c", "coach"]) ||
    ["md-rv", "hd-rv", "diesel-pusher-rv"].includes(vehicleType);

  const isTractor =
    hasKeyword(text, ["tractor", "day cab", "daycab", "sleeper"]) || vehicleType === "tractor";

  const isTrailer =
    hasKeyword(text, ["trailer", "dry van", "reefer", "flatbed", "step deck", "lowboy", "landoll"]) ||
    ["semi-trailer", "travel-trailer"].includes(vehicleType);

  if (hasKeyword(text, ["diesel pusher", "rear diesel", "rear engine diesel"])) {
    category = "Motorhome";
    subtype = "Class A Diesel Pusher";
    configuration = "Rear engine diesel";
    detectedType = "diesel-pusher-rv";
    requiresExtendedReach = true;
    reasons.push("Diesel pusher keywords detected");
  } else if (isMotorhome) {
    category = "Motorhome";

    if (hasMotorhomeChassisText) {
      subtype = "Motorhome Chassis";
      detectedType = detectedType || (Number(input.gvwrTo) > 26000 ? "hd-rv" : "md-rv");
      reasons.push("Motor home chassis VIN/body text detected");
    } else if (normalizedManualMotorhomeClass === "A") {
      subtype = "Class A";
      detectedType = detectedType || (Number(input.gvwrTo) > 26000 ? "hd-rv" : "md-rv");
      reasons.push("Manual motorhome class A selected");
    } else if (normalizedManualMotorhomeClass === "B") {
      subtype = "Class B";
      detectedType = detectedType || "md-rv";
      reasons.push("Manual motorhome class B selected");
    } else if (normalizedManualMotorhomeClass === "C") {
      subtype = "Class C";
      detectedType = detectedType || "md-rv";
      reasons.push("Manual motorhome class C selected");
    } else if (hasKeyword(text, ["class b", "camper van", "sprinter"])) {
      subtype = "Class B";
      detectedType = detectedType || "md-rv";
      reasons.push("Class B / van-based RV keywords detected");
    } else if (hasKeyword(text, ["class c", "cutaway"])) {
      subtype = "Class C";
      detectedType = detectedType || "md-rv";
      reasons.push("Class C / cutaway keywords detected");
    } else {
      subtype = "Class A";
      detectedType = detectedType || (Number(input.gvwrTo) > 26000 ? "hd-rv" : "md-rv");
      reasons.push("Motorhome keywords detected");
    }

    configuration = lengthFeet >= 36 ? "Long coach" : "Standard coach";
  } else if (isTractor) {
    category = "Tractor";
    subtype = hasKeyword(text, ["sleeper"])
      ? "Sleeper"
      : hasKeyword(text, ["day cab", "daycab"])
      ? "Day Cab"
      : "Unknown";
    configuration = hasKeyword(text, ["6x4", "tandem"])
      ? "Tandem drive"
      : hasKeyword(text, ["4x2", "single axle"])
      ? "Single drive"
      : "Road tractor";
    detectedType = detectedType || "tractor";
    reasons.push("Tractor keywords detected");
  } else if (vehicleType === "semi-combination") {
    category = "Combination";
    subtype = "Tractor Trailer";
    configuration = "Power unit with trailer";
    reasons.push("Semi combination selected");
  } else if (isTrailer) {
    category = vehicleType === "travel-trailer" ? "RV Trailer" : "Trailer";
    subtype = hasKeyword(text, ["travel trailer"])
      ? "Travel Trailer"
      : hasKeyword(text, ["reefer"])
      ? "Reefer"
      : hasKeyword(text, ["flatbed", "step deck"])
      ? "Open Deck Trailer"
      : hasKeyword(text, ["dry van"])
      ? "Dry Van"
      : "Trailer";
    configuration = hasKeyword(text, ["landoll"])
      ? "Hydraulic tail trailer"
      : hasKeyword(text, ["lowboy"])
      ? "Lowboy"
      : "Towable trailer";
    detectedType = detectedType || (vehicleType === "travel-trailer" ? "travel-trailer" : "semi-trailer");
    reasons.push("Trailer keywords detected");
  } else if (vehicleType) {
    const fallbackMap = {
      ld: { category: "Light Duty Vehicle", subtype: "Passenger / pickup", configuration: "2-axle road vehicle" },
      md: { category: "Medium Duty Truck", subtype: "Straight truck", configuration: "2-axle truck" },
      hd: { category: "Heavy Duty Truck", subtype: "Straight truck", configuration: "Heavy chassis" },
      "md-rv": { category: "Motorhome", subtype: "Class C / light Class A", configuration: "Coach" },
      "hd-rv": { category: "Motorhome", subtype: "Class A", configuration: "Heavy coach" }
    };

    const fallback = fallbackMap[vehicleType];
    if (fallback) {
      category = fallback.category;
      subtype = fallback.subtype;
      configuration = fallback.configuration;
      reasons.push("Vehicle type selection used as fallback");
    }
  }

  const axleCount = inferAxles({
    text,
    explicitAxles: input.numberOfAxles || input.aiAxles,
    vehicleType: detectedType || vehicleType,
    lengthFeet,
    isMotorhome,
    isTractor,
    isTrailer
  });

  const lengthHint = inferLengthHint({
    vehicleType: detectedType || vehicleType,
    text,
    lengthFeet,
    isMotorhome,
    isTrailer,
    isTractor
  });

  const motorhomeScenario =
    category === "Motorhome"
      ? inferMotorhomeScenario({ subtype, detectedType, text })
      : { heightHint: "", scenarioTitle: "", scenarioNotes: [] };

  if (axleCount) reasons.push(`Axle estimate set to ${axleCount}`);
  if (input.gvwrTo) reasons.push(`GVWR ${input.gvwrTo} used for weight class inference`);

  const signalCount = reasons.length + (input.make ? 1 : 0) + (input.model ? 1 : 0) + (input.body ? 1 : 0);
  const confidence =
    signalCount >= 5 ? "High" : signalCount >= 3 ? "Medium" : signalCount >= 1 ? "Low" : "Very Low";

  return {
    category,
    subtype,
    axles: axleCount ? `${axleCount}` : "",
    configuration,
    confidence,
    detectedType: detectedType || vehicleType,
    requiresExtendedReach,
    lengthHint: lengthHint.label,
    lengthConfidence: lengthHint.confidence,
    reasons,
    motorhomeHeightHint: motorhomeScenario.heightHint,
    motorhomeScenarioTitle: motorhomeScenario.scenarioTitle,
    motorhomeScenarioNotes: motorhomeScenario.scenarioNotes
  };
}

export function inferTowRequirements(profile = {}, form = {}) {
  const notes = [];
  let recommendation = "";

  const axles = Number(profile.axles) || 0;
  const isHeavy = ["hd", "hd-rv", "diesel-pusher-rv"].includes(profile.detectedType);
  const isMotorhome = profile.category === "Motorhome";

  if (profile.detectedType === "diesel-pusher-rv") {
    recommendation = "Heavy Duty Wrecker with extended reach underlift OR Lowboy";
    notes.push("Rear engine coach");
    notes.push("Long rear overhang - risk of frame damage");
    notes.push("Verify ride height before tow");
  } else if (isMotorhome) {
    recommendation = isHeavy ? "Heavy Duty Wrecker" : "Medium Duty Wrecker";

    if (profile.requiresExtendedReach) {
      notes.push("Extended reach underlift recommended");
    }
  } else if (profile.category === "Tractor") {
    recommendation = "Heavy Duty Wrecker";

    if (axles >= 3) {
      notes.push("Tandem axle tractor - heavy lift required");
    }
  } else if ((profile.category || "").includes("Trailer")) {
    recommendation = "Tractor or towable solution";

    if (form.trailerLoaded === "Yes") {
      notes.push("Loaded trailer - confirm weight before dispatch");
    }
  }

  if (!recommendation) {
    if (isHeavy) recommendation = "Heavy Duty Wrecker";
    else if (profile.detectedType === "md") recommendation = "Medium Duty Wrecker";
    else recommendation = "Light Duty Wrecker";
  }

  return {
    towRecommendation: recommendation,
    towNotes: notes
  };
}
