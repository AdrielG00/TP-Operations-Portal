import { getTPG } from "./tpg";

const YES = "Yes";
const NOT_ROADWORTHY = "Not Roadworthy";

const toNumber = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const getDutyClass = (type) => {
  switch (type) {
    case "ld":
      return "Light Duty";
    case "md":
    case "md-rv":
      return "Medium Duty";
    default:
      return "Heavy Duty";
  }
};

const getVendor = (equipment) => {
  if (equipment.includes("Light Duty")) return "Light Duty Vendor";
  if (equipment.includes("Medium Duty")) return "Medium Duty Vendor";
  return "Heavy Duty Vendor";
};

const chooseHaulEquipment = ({ vehicleType, height, maxGVWR, requiresExtendedReach }) => {
  if (vehicleType === "diesel-pusher-rv" || requiresExtendedReach) {
    return "Lowboy / RGN / Dollies";
  }

  if (maxGVWR > 26000) {
    if (height < 12) return "Landoll / Dollies";
    return "Lowboy / RGN / Dollies";
  }

  if (height < 9.6) return `${getDutyClass(vehicleType)} Rollback`;
  if (height < 12) return "Landoll / Dollies";
  return "Lowboy / RGN / Dollies";
};

const formatMoney = (value) => `$${Math.round(value)}`;

const buildStandardTowDecision = (form, profile) => {
  const maxGVWR = toNumber(form.maxGVWR);
  const isClass8 = maxGVWR >= 33001;
  const isClass8Motorhome = maxGVWR >= 33001 && profile.category === "Motorhome";
  const height = toNumber(form.height);

  const frontBad = form.frontTireCondition === NOT_ROADWORTHY;
  const rearBad = form.rearTireCondition === NOT_ROADWORTHY;
  const tireIssueWithoutSpare = (frontBad || rearBad) && form.spareTireAvailable === "No";
  const nonRollingAxle = form.axlesRolling === "No";
  const steerAxleDamage = form.steerAxleDamage === YES;
  const driveAxleDamage = form.driveAxleDamage === YES;
  const tagAxleDamage = form.tagAxleDamage === YES;
  const suspensionDamage = form.suspensionDamage === YES;

  const loaded =
    form.loadedStatus === "loaded" ||
    (form.vehicleType === "semi-trailer" && form.trailerLoaded === "Yes");

  const collisionScene = form.sceneType === "accident";

  const cannotRollFreely =
    nonRollingAxle ||
    steerAxleDamage ||
    driveAxleDamage ||
    tagAxleDamage ||
    suspensionDamage ||
    tireIssueWithoutSpare;

  const whyNotWheelLift = [];
  const smartFlags = [];

  if (nonRollingAxle) whyNotWheelLift.push("One or more axles are not rolling");
  if (tireIssueWithoutSpare) whyNotWheelLift.push("Load-bearing tire damage with no spare available");
  if (steerAxleDamage) whyNotWheelLift.push("Steer axle damage increases risk of unstable tow");
  if (driveAxleDamage) whyNotWheelLift.push("Drive axle damage points toward haul or specialty setup");
  if (tagAxleDamage) whyNotWheelLift.push("Tag axle damage may prevent safe road tow");
  if (suspensionDamage) whyNotWheelLift.push("Suspension damage suggests trailer or rollback");
  if (profile.requiresExtendedReach || isClass8Motorhome) {
    whyNotWheelLift.push("Rear-engine coach requires extended-reach heavy equipment");
  }
  if (loaded && maxGVWR > 9000) {
    whyNotWheelLift.push("Loaded unit may exceed practical wheel-lift handling");
  }

  if (collisionScene) {
    smartFlags.push("ACCIDENT SCENE - VERIFY HIDDEN STEERING / SUSPENSION DAMAGE");
  }
  if (profile.requiresExtendedReach || isClass8Motorhome) {
    smartFlags.push("EXTENDED REACH WRECKER NEEDED FOR REAR-ENGINE COACH");
  }
  if (tireIssueWithoutSpare) {
    smartFlags.push("NO SPARE AVAILABLE - PLAN TO HAUL IF DAMAGED TIRE IS ON LOAD-BEARING AXLE");
  }
  if (loaded) {
    smartFlags.push("UNIT REPORTED LOADED - VERIFY CARGO / CONTENT WEIGHT BEFORE FINAL DISPATCH");
  }

  let dispatch = "";
  let reason = "";

  if (cannotRollFreely) {
    dispatch = chooseHaulEquipment({
      vehicleType: form.vehicleType,
      height,
      maxGVWR,
      requiresExtendedReach: profile.requiresExtendedReach || isClass8Motorhome
    });
    reason = `Haul recommended due to ${whyNotWheelLift.join(", ").toLowerCase()}`;
  } else if (
    profile.requiresExtendedReach ||
    form.vehicleType === "diesel-pusher-rv" ||
    isClass8Motorhome
  ) {
    dispatch = "HD Wrecker (Must Have Extended Reach)";
    reason = isClass8
      ? "Class 8 GVWR - Possible diesel pusher / tag axle coach"
      : "Diesel pusher - Generators up front - Low clearance - Air suspension and brakes";
  } else if (maxGVWR > 26000) {
    dispatch = "Heavy Duty Wrecker";
    reason = loaded ? "Roadworthy heavy unit with load consideration" : "Roadworthy heavy unit";
  } else if (maxGVWR > 9000) {
    dispatch = "Medium Duty Wrecker";
    reason = loaded ? "Roadworthy medium unit with load consideration" : "Roadworthy medium unit";
  } else {
    dispatch = "Wheel Lift Wrecker";
    reason = "Roadworthy light unit";
  }

  if (maxGVWR > 26000) {
    dispatch = dispatch
      .replace("Light Duty", "Heavy Duty")
      .replace("Medium Duty", "Heavy Duty");
  } else if (maxGVWR > 9000) {
    dispatch = dispatch.replace("Light Duty", "Medium Duty");
  }

  const specialty =
    whyNotWheelLift.length > 0 &&
    height >= 9.6 &&
    !profile.requiresExtendedReach &&
    form.vehicleType !== "diesel-pusher-rv" &&
    !isClass8Motorhome;

  const tpgType = ["tractor", "semi-trailer"].includes(form.vehicleType) ? "hd" : form.vehicleType;

  const tpgOptions = {
    serviceType: form.serviceType,
    hitchType: form.hitchType,
    length: form.length
  };

  const baseTPG = getTPG(tpgType, form.miles || 0, tpgOptions);
  const liveTPG = getTPG(tpgType, form.miles || 0, {
    ...tpgOptions,
    specialty
  });

  const tpgBreakdown = [`Base ${form.serviceType || "tow"} TPG: ${formatMoney(baseTPG)}`];
  if (specialty) {
    tpgBreakdown.push(`Specialty equipment +65%: ${formatMoney(liveTPG - baseTPG)}`);
    smartFlags.push("SPECIALTY EQUIPMENT (+65%)");
  }

  return {
    dispatch,
    reason,
    liveTPG,
    vendorType: getVendor(dispatch),
    whyNotWheelLift,
    smartFlags,
    tpgBreakdown
  };
};

const buildSplitTowDecision = (form) => {
  const smartFlags = [];
  const whyNotWheelLift = [];
  const tpgBreakdown = [];
  const miles = form.miles || 0;

  const tractorFrontTireBad = form.tractorFrontTire === NOT_ROADWORTHY;
  const tractorRearTireBad = form.tractorRearTire === NOT_ROADWORTHY;
  const tractorFrontAxleNo = form.tractorFrontAxleRolling === "No";
  const tractorRearAxleNo = form.tractorRearAxleRolling === "No";
  const tractorNeedsHaul =
    (tractorFrontTireBad && tractorRearTireBad) || (tractorFrontAxleNo && tractorRearAxleNo);

  const tractorHeight = toNumber(form.tractorHeight);
  const trailerLoaded = form.trailerLoaded === YES;
  const trailerWeight = trailerLoaded ? toNumber(form.trailerWeight) : 0;
  const trailerHeight = toNumber(form.trailerHeight);
  const trailerFrontTireBad = form.trailerFrontTire === NOT_ROADWORTHY;
  const trailerRearTireBad = form.trailerRearTire === NOT_ROADWORTHY;
  const trailerAxlesNotRolling = form.trailerAxlesRolling === "No";
  const trailerCanChainAxle = form.trailerCanChainAxle === YES;
  const trailerDisabled = trailerFrontTireBad || trailerRearTireBad || trailerAxlesNotRolling;
  const trailerNeedsHaul = trailerDisabled && (trailerLoaded || !trailerCanChainAxle);
  const needsSplitTow = tractorNeedsHaul || trailerDisabled;

  if (needsSplitTow) {
    smartFlags.push("SPLIT TOW REQUIRED");
  }

  if (tractorNeedsHaul) {
    whyNotWheelLift.push("Tractor needs haul because both axle groups are disabled or both axle groups do not roll");
    if (form.tractorWindFairing === YES) {
      smartFlags.push("VERIFY TRACTOR HEIGHT INCLUDING WIND FAIRING BEFORE ASSIGNING HAUL EQUIPMENT");
    }
  }

  if (trailerDisabled) {
    if (!trailerLoaded && trailerCanChainAxle) {
      smartFlags.push("EMPTY TRAILER - CHAIN AXLE AND TOW WITH HD WRECKER");
    } else if (!trailerLoaded) {
      whyNotWheelLift.push("Empty trailer is disabled and no chain-axle plan is confirmed");
    } else {
      whyNotWheelLift.push("Loaded trailer is disabled and requires trailer-specific handling");
    }
  }

  const tractorBaseTPG = getTPG("hd", miles, { serviceType: "tow" });
  const tractorTPG = getTPG("hd", miles, {
    serviceType: "tow",
    specialty: tractorNeedsHaul
  });
  const trailerBaseTPG = getTPG("hd", miles, { serviceType: "tow" });
  const trailerTPG = getTPG("hd", miles, {
    serviceType: "tow",
    specialty: trailerNeedsHaul
  });

  let laborCount = 0;
  if (trailerDisabled && !trailerLoaded && trailerCanChainAxle) {
    laborCount += 1;
    smartFlags.push("CHAIN AXLE LABOR ADDED");
  }

  const laborTPG = laborCount * 150;
  const liveTPG = tractorTPG + trailerTPG + laborTPG;

  tpgBreakdown.push(`Tractor base TPG: ${formatMoney(tractorBaseTPG)}`);
  if (tractorNeedsHaul) {
    tpgBreakdown.push(`Tractor specialty +65%: ${formatMoney(tractorTPG - tractorBaseTPG)}`);
  }
  tpgBreakdown.push(`Trailer base TPG: ${formatMoney(trailerBaseTPG)}`);
  if (trailerNeedsHaul) {
    tpgBreakdown.push(`Trailer specialty +65%: ${formatMoney(trailerTPG - trailerBaseTPG)}`);
  }
  if (laborCount) {
    tpgBreakdown.push(`Labor (${laborCount} x $150): ${formatMoney(laborTPG)}`);
  }
  tpgBreakdown.push(`Total TPG: ${formatMoney(liveTPG)}`);

  let dispatch = "Heavy Duty Wrecker";
  let reason = "Both assets appear towable with heavy duty equipment";
  let wheelLiftDecision = "Wrecker remains viable";

  if (tractorNeedsHaul && trailerNeedsHaul) {
    const tractorDispatch = chooseHaulEquipment({
      vehicleType: "tractor",
      height: tractorHeight,
      maxGVWR: 30000,
      requiresExtendedReach: false
    });
    const trailerDispatch = chooseHaulEquipment({
      vehicleType: "semi-trailer",
      height: trailerHeight,
      maxGVWR: trailerWeight > 0 ? trailerWeight : 30000,
      requiresExtendedReach: false
    });
    dispatch = `${tractorDispatch} + ${trailerDispatch}`;
    reason = "Both tractor and trailer require haul treatment (only chain trailer axles if empty)";
    wheelLiftDecision = "Specialty Equipment Required";
  } else if (tractorNeedsHaul) {
    dispatch = `${chooseHaulEquipment({
      vehicleType: "tractor",
      height: tractorHeight,
      maxGVWR: 30000,
      requiresExtendedReach: false
    })} + Heavy Duty Wrecker`;
    reason = "Tractor requires haul; trailer remains towable";
    wheelLiftDecision = "Mixed: one asset hauled, one asset towable by wrecker";
  } else if (trailerNeedsHaul) {
    dispatch = `Heavy Duty Wrecker + ${chooseHaulEquipment({
      vehicleType: "semi-trailer",
      height: trailerHeight,
      maxGVWR: trailerWeight > 0 ? trailerWeight : 30000,
      requiresExtendedReach: false
    })}`;
    reason = "Trailer requires haul (only chain axle if empty); tractor remains towable";
    wheelLiftDecision = "Mixed: one asset towable by wrecker, one asset hauled";
  } else if (trailerDisabled && !trailerLoaded && trailerCanChainAxle) {
    dispatch = "Heavy Duty Wrecker";
    reason = "Empty disabled trailer can be chain-axled and towed; tractor remains towable";
    wheelLiftDecision = "Wrecker remains viable with chained axle";
  }

  if (trailerLoaded && !form.trailerWeight) {
    smartFlags.push("TRAILER MARKED LOADED - ONLY CHAIN AXLE IF EMPTY. DOLLIES IF CARGO UNDER 20K");
  }

  if (!trailerLoaded && form.trailerWeight) {
    smartFlags.push("TRAILER WEIGHT IGNORED BECAUSE TRAILER IS MARKED EMPTY");
  }

  return {
    dispatch,
    reason,
    liveTPG,
    vendorType: getVendor(dispatch),
    whyNotWheelLift,
    smartFlags,
    tpgBreakdown,
    wheelLiftDecision
  };
};

export function evaluateDispatch(form, profile) {
  const baseFlags = [];
  if (!form.vin && form.unitDescription) {
    baseFlags.push("PROFILE INFERRED FROM MANUAL DESCRIPTION");
  }
  if (profile.lengthHint && !form.length) {
    baseFlags.push(`LENGTH ESTIMATE ONLY: ${profile.lengthHint}`);
  }

  if (form.serviceType === "split-tow" || form.vehicleType === "semi-combination") {
    const splitTow = buildSplitTowDecision(form);
    return {
      ...splitTow,
      smartFlags: [...baseFlags, ...splitTow.smartFlags]
    };
  }

  const standard = buildStandardTowDecision(form, profile);
  return {
    ...standard,
    smartFlags: [...baseFlags, ...standard.smartFlags]
  };
}