import { useEffect, useState } from "react";
import { inferVehicleProfile, inferTowRequirements } from "../utils/dispatchIntelligence";
import { evaluateDispatch } from "../utils/dispatchRules";
import { decodeVIN } from "../utils/vinDecoder";

const INITIAL_FORM = {
  vin: "",
  vinYear: "",
  vinMake: "",
  vinModel: "",
  vinBody: "",
  vinGVWR: "",
  vinGVWRClass: "",
  vinWeightClass: "",
  maxGVWR: "",
  numberOfAxles: "",
  driveType: "",
  cabType: "",
  trailerBodyType: "",
  serviceType: "",
  vehicleType: "",
  sceneType: "",
  unitDescription: "",
  loadedStatus: "",
  miles: "",
  height: "",
  hitchType: "",
  motorhomeClass: "",
  frontTireCondition: "",
  rearTireCondition: "",
  tirePosition: "",
  axlesRolling: "",
  spareTireAvailable: "",
  steerAxleDamage: "",
  driveAxleDamage: "",
  tagAxleDamage: "",
  steeringDamage: "",
  suspensionDamage: "",
  drivelineDamage: "",
  canRollInNeutral: "",
  offRoadRecovery: "",
  keysOnSite: "",
  operable: "",
  brakesLocked: "",
  airBrakes: "",
  length: "",
  trailerHasPower: "",
  trailerSlidesIn: "",
  trailerJacksLowered: "",
  motorhomeSlidesIn: "",
  tractorFrontTire: "",
  tractorRearTire: "",
  tractorFrontAxleRolling: "",
  tractorRearAxleRolling: "",
  tractorHeight: "",
  tractorWindFairing: "",
  trailerFrontTire: "",
  trailerRearTire: "",
  trailerAxlesRolling: "",
  trailerHeight: "",
  trailerLoaded: "",
  trailerCanChainAxle: "",
  trailerWeight: "",
  dispatchType: "",
  vendorType: "",
  equipmentReason: "",
  wheelLiftDecision: "",
  whyNotWheelLift: [],
  liveTPG: 0,
  smartFlags: [],
  tpgBreakdown: [],
  script: "",
  aiCategory: "",
  aiSubtype: "",
  aiAxles: "",
  aiConfiguration: "",
  aiConfidence: "",
  aiRequiresExtendedReach: "",
  aiLengthHint: "",
  aiLengthConfidence: "",
  aiReasonTrail: [],
  aiTowRecommendation: "",
  aiTowNotes: [],
  motorhomeHeightHint: "",
  motorhomeScenarioTitle: "",
  motorhomeScenarioNotes: []
};

const SELECT_OPTIONS = {
  serviceType: [
    { value: "tow", label: "Tow" },
    { value: "winch", label: "Winch" },
    { value: "tire", label: "Tire" },
    { value: "split-tow", label: "Split Tow" }
  ],
  vehicleType: [
    { value: "ld", label: "LD" },
    { value: "md", label: "MD" },
    { value: "hd", label: "HD" },
    { value: "md-rv", label: "MD Motorhome" },
    { value: "hd-rv", label: "HD Motorhome" },
    { value: "diesel-pusher-rv", label: "Diesel Pusher" },
    { value: "travel-trailer", label: "Travel Trailer" },
    { value: "tractor", label: "Tractor" },
    { value: "semi-trailer", label: "Semi Trailer" },
    { value: "semi-combination", label: "Semi Combination" }
  ],
  sceneType: [
    { value: "roadside", label: "Roadside" },
    { value: "residence", label: "Residence" },
    { value: "accident", label: "Accident Scene" },
    { value: "storage", label: "Storage Lot" },
    { value: "ditch", label: "Ditch / Off-Road" }
  ],
  loadedStatus: [
    { value: "loaded", label: "Loaded" },
    { value: "unloaded", label: "Unloaded" }
  ],
  tireCondition: [
    { value: "Good", label: "Good" },
    { value: "Not Roadworthy", label: "Not Roadworthy" }
  ],
  yesNo: [
    { value: "Yes", label: "Yes" },
    { value: "No", label: "No" }
  ],
  hitchType: [
    { value: "Ball", label: "Ball" },
    { value: "Fifth Wheel", label: "Fifth Wheel" },
    { value: "Gooseneck", label: "Gooseneck" },
    { value: "Unknown", label: "Unknown" }
  ],
  motorhomeClass: [
    { value: "A", label: "Class A" },
    { value: "B", label: "Class B" },
    { value: "C", label: "Class C" }
  ]
};

const renderOptions = (options) => [
  <option key="" value="">
    Select
  </option>,
  ...options.map((option) => (
    <option key={option.value} value={option.value}>
      {option.label}
    </option>
  ))
];

const buildVerificationLines = (form, { isMotorhome, isTravelTrailer }) => {
  if (form.serviceType !== "tow") return [];

  const checks = [
    `Axles rolling: ${form.axlesRolling || "Unknown"}`,
    `Front tire: ${form.frontTireCondition || "Unknown"}`,
    `Rear tire: ${form.rearTireCondition || "Unknown"}`,
    `Spare available: ${form.spareTireAvailable || "Unknown"}`,
    `Steer axle damage: ${form.steerAxleDamage || "Unknown"}`,
    `Drive axle damage: ${form.driveAxleDamage || "Unknown"}`,
    `Tag axle damage: ${form.tagAxleDamage || "Unknown"}`,
    `Suspension damage: ${form.suspensionDamage || "Unknown"}`,
    `Can roll in neutral / driveline disconnected: ${form.canRollInNeutral || "Unknown"}`
  ];

  if (isMotorhome) {
    checks.unshift(`Motorhome class: ${form.motorhomeClass || "Unknown"}`);
    checks.push(`Slides in: ${form.motorhomeSlidesIn || "Unknown"}`);
  }

  if (isTravelTrailer) {
    checks.push(
      `Hitch type: ${form.hitchType || "Unknown"}`,
      `Length: ${form.length || form.aiLengthHint || "Unknown"}`,
      `Axle count: ${form.numberOfAxles || form.aiAxles || "Unknown"}`,
      `Has power: ${form.trailerHasPower || "Unknown"}`,
      `Slides in: ${form.trailerSlidesIn || "Unknown"}`,
      `Jacks lowered: ${form.trailerJacksLowered || "Unknown"}`
    );
  }

  if (form.axlesRolling === "No") {
    checks.push(`Brakes locked: ${form.brakesLocked || "Unknown"}`);
  }

  checks.push(
    `Air brakes: ${form.airBrakes || "Unknown"}`,
    `Keys on site: ${form.keysOnSite || "Unknown"}`,
    `Operable: ${form.operable || "Unknown"}`
  );

  return checks;
};

const buildScript = (form, dispatch, reason, liveTPG) => {
  const isSplitTowFlow =
    form.serviceType === "split-tow" || form.vehicleType === "semi-combination";

  const isMotorhome = form.aiCategory === "Motorhome";
  const profileLabel =
    form.aiSubtype && form.aiSubtype !== "Unknown"
      ? form.aiSubtype
      : form.aiCategory || "Unknown";

  const lengthDisplay = form.length || form.aiLengthHint || "Unknown";
  const heightDisplay = form.height || (isMotorhome ? form.motorhomeHeightHint || "Unknown" : "Unknown");
  const verificationLines = buildVerificationLines(form, {
    isMotorhome,
    isTravelTrailer: form.vehicleType === "travel-trailer"
  });

  const lines = [
    `VIN: ${form.vin || "Not provided"}`,
    `UNIT: ${`${form.vinYear} ${form.vinMake} ${form.vinModel}`.trim() || form.unitDescription || "Unknown"}`,
    `SCENE: ${form.sceneType || "Unknown"}`,
    `GVWR: ${form.vinGVWR || "Unknown"}`,
    `GVWR CLASS: ${form.vinGVWRClass || "Unknown"}`,
    `MAX GVWR: ${form.maxGVWR || "Unavailable"}`,
    `VIN - BODY: ${form.vinBody || "Unknown"}`,
    `PROFILE: ${profileLabel}`,
    `AXLES: ${form.aiAxles || form.numberOfAxles || "Unknown"}`,
    `CONFIGURATION: ${form.aiConfiguration || "Unknown"}`,
    "",
    `EQUIPMENT SUGGESTED: ${dispatch}`,
    `REASON: ${reason}`,
    `WHEEL LIFT STATUS: ${form.wheelLiftDecision || "Pending"}`,
    `SERVICE: ${form.serviceType || "Unknown"}`,
    `WEIGHT CLASS: ${form.vehicleType || "Unknown"}`,
    `MILES: ${form.miles || "0"}`
  ];

  if (!isSplitTowFlow) {
    if (form.vehicleType === "semi-trailer") {
      lines.push(
        `LOADED: ${form.trailerLoaded || "Unknown"}`,
        `TRAILER WEIGHT: ${form.trailerLoaded === "Yes" ? form.trailerWeight || "Unknown" : "Ignored - empty trailer"}`,
        `HEIGHT: ${heightDisplay}`,
        `LENGTH: ${lengthDisplay}`
      );
    } else {
      lines.push(
        `HEIGHT: ${heightDisplay}`,
        `LENGTH: ${lengthDisplay}`
      );
    }

    if (form.vehicleType === "travel-trailer") {
      lines.push(
        `HITCH TYPE: ${form.hitchType || "Unknown"}`,
        `AXLE COUNT: ${form.numberOfAxles || form.aiAxles || "Unknown"}`,
        `HAS POWER: ${form.trailerHasPower || "Unknown"}`,
        `SLIDES IN: ${form.trailerSlidesIn || "Unknown"}`,
        `JACKS LOWERED: ${form.trailerJacksLowered || "Unknown"}`
      );
    }
  }

  lines.push(`TPG: $${liveTPG}`);

  if (form.aiTowRecommendation) {
    lines.push(`TOW RECOMMENDATION: ${form.aiTowRecommendation}`);
  }

  if (form.unitDescription) {
    lines.push("", "--- CALLER DESCRIPTION ---", form.unitDescription);
  }

  if (isMotorhome) {
    lines.push(
      "",
      "--- MOTORHOME SCENARIO ---",
      `Coach type: ${profileLabel}`,
      `Manual class selected: ${form.motorhomeClass || "Unknown"}`,
      `Suggested height: ${form.motorhomeHeightHint || "Unknown"}`,
      `Slides in: ${form.motorhomeSlidesIn || "Unknown"}`
    );

    if (form.motorhomeScenarioNotes?.length) {
      lines.push(...form.motorhomeScenarioNotes);
    }
  }

  if (!isSplitTowFlow && verificationLines.length) {
    lines.push("", "--- VERIFY BEFORE DISPATCH ---", ...verificationLines);
  }

  if (isSplitTowFlow) {
    lines.push(
      "",
      "--- TRACTOR ---",
      `Front tire: ${form.tractorFrontTire || "Unknown"}`,
      `Rear tire: ${form.tractorRearTire || "Unknown"}`,
      `Front axle rolling: ${form.tractorFrontAxleRolling || "Unknown"}`,
      `Rear axle rolling: ${form.tractorRearAxleRolling || "Unknown"}`,
      `Height: ${form.tractorHeight || "Unknown"}`,
      `Wind fairing: ${form.tractorWindFairing || "Unknown"}`,
      "",
      "--- TRAILER ---",
      `Front tire: ${form.trailerFrontTire || "Unknown"}`,
      `Rear tire: ${form.trailerRearTire || "Unknown"}`,
      `Axles rolling: ${form.trailerAxlesRolling || "Unknown"}`,
      `Height: ${form.trailerHeight || "Unknown"}`,
      `Loaded: ${form.trailerLoaded || "Unknown"}`,
      `Chain axle possible: ${form.trailerCanChainAxle || "Unknown"}`,
      `Weight: ${form.trailerLoaded === "Yes" ? form.trailerWeight || "Unknown" : "Ignored - empty trailer"}`
    );
  }

  if (form.whyNotWheelLift.length) {
    lines.push("", "--- WHY NOT WHEEL LIFT ---", ...form.whyNotWheelLift);
  }

  if (form.aiTowNotes?.length) {
    lines.push("", "--- TOW NOTES ---", ...form.aiTowNotes);
  }

  if (form.tpgBreakdown.length) {
    lines.push("", "--- TPG BREAKDOWN ---", ...form.tpgBreakdown);
  }

  if (form.smartFlags.length) {
    lines.push("", "--- FLAGS ---", ...form.smartFlags);
  }

  return lines.join("\n");
};

const calculateDerivedForm = (nextForm) => {
  const updated = { ...nextForm };
  const maxGVWR = Number(updated.maxGVWR) || 0;
  const isSplitTowFlow =
    updated.serviceType === "split-tow" || updated.vehicleType === "semi-combination";

  if (updated.trailerLoaded !== "Yes") {
    updated.trailerWeight = "";
  }

  if (updated.vehicleType === "semi-trailer") {
    updated.loadedStatus =
      updated.trailerLoaded === "Yes"
        ? "loaded"
        : updated.trailerLoaded === "No"
        ? "unloaded"
        : "";

    if (updated.trailerLoaded !== "Yes") {
      updated.trailerWeight = "";
    }
  } else if (!isSplitTowFlow) {
    updated.loadedStatus = "";
  }

  const profile = inferVehicleProfile({
    make: updated.vinMake,
    model: updated.vinModel,
    body: updated.vinBody,
    gvwrTo: maxGVWR,
    numberOfAxles: updated.numberOfAxles,
    driveType: updated.driveType,
    cabType: updated.cabType,
    trailerBodyType: updated.trailerBodyType,
    vehicleType: updated.vehicleType,
    unitDescription: updated.unitDescription,
    length: updated.length,
    motorhomeClass: updated.motorhomeClass
  });

  const tow = inferTowRequirements(profile, updated);

  updated.aiTowRecommendation = tow.towRecommendation;
  updated.aiTowNotes = tow.towNotes;

  if (!updated.vehicleType && profile.detectedType) {
    updated.vehicleType = profile.detectedType;
  }

  if (!isSplitTowFlow && ["diesel-pusher-rv", "semi-trailer", "tractor"].includes(updated.vehicleType)) {
    updated.height = updated.height || "13.6";
  }

  updated.aiCategory = profile.category;
  updated.aiSubtype = profile.subtype;
  updated.aiAxles = profile.axles;
  updated.aiConfiguration = profile.configuration;
  updated.aiConfidence = profile.confidence;
  updated.aiRequiresExtendedReach = profile.requiresExtendedReach ? "Yes" : "No";
  updated.aiLengthHint = profile.lengthHint;
  updated.aiLengthConfidence = profile.lengthConfidence;
  updated.aiReasonTrail = profile.reasons;
  updated.motorhomeHeightHint = profile.motorhomeHeightHint;
  updated.motorhomeScenarioTitle = profile.motorhomeScenarioTitle;
  updated.motorhomeScenarioNotes = profile.motorhomeScenarioNotes;

  const decision = evaluateDispatch(updated, profile);

  updated.dispatchType = decision.dispatch;
  updated.equipmentReason = decision.reason;
  updated.vendorType = decision.vendorType;
  updated.liveTPG = decision.liveTPG;
  updated.smartFlags = decision.smartFlags;
  updated.whyNotWheelLift = decision.whyNotWheelLift;
  updated.tpgBreakdown = decision.tpgBreakdown || [];
  updated.wheelLiftDecision =
    decision.wheelLiftDecision ||
    (decision.whyNotWheelLift.length ? "Do not send wheel lift" : "Wheel lift / wrecker remains viable");
  updated.script = buildScript(updated, decision.dispatch, decision.reason, decision.liveTPG);

  return updated;
};

export default function Verifications({ setTab }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [decodeStatus, setDecodeStatus] = useState("idle");
  const [copyStatus, setCopyStatus] = useState("");

  const update = (field, value) => {
    setForm((prev) => calculateDerivedForm({ ...prev, [field]: value }));
  };

  const handleVINDecode = async (vin) => {
    setDecodeStatus("loading");
    const data = await decodeVIN(vin);

    if (!data) {
      setDecodeStatus("error");
      return;
    }

    setForm((prev) => {
      let vehicleType = prev.vehicleType;

      if (data.detectedType) {
        vehicleType = data.detectedType;
      } else if (data.weightClass === "LD") {
        vehicleType = "ld";
      } else if (data.weightClass === "MD") {
        vehicleType = "md";
      } else if (data.weightClass === "HD") {
        vehicleType = "hd";
      }

      return calculateDerivedForm({
        ...prev,
        vin,
        vinYear: data.year,
        vinMake: data.make,
        vinModel: data.model,
        vinBody: data.body,
        vinGVWR: data.gvwrDisplay,
        vinGVWRClass: data.gvwrClass,
        vinWeightClass: data.weightClass,
        maxGVWR: data.gvwrTo,
        numberOfAxles: data.numberOfAxles,
        driveType: data.driveType,
        cabType: data.cabType,
        trailerBodyType: data.trailerBodyType,
        vehicleType
      });
    });

    setDecodeStatus("success");
  };

  useEffect(() => {
    localStorage.setItem(
      "verificationData",
      JSON.stringify({
        vehicleType: form.vehicleType,
        miles: form.miles,
        hitchType: form.hitchType,
        length: form.length,
        serviceType: form.serviceType,
        verificationTPG: form.liveTPG
      })
    );
  }, [form.liveTPG, form.miles, form.vehicleType, form.hitchType, form.length, form.serviceType]);

  const sendToQuote = () => {
    if (!form.vehicleType || !form.serviceType || !Number.isFinite(form.liveTPG) || form.liveTPG <= 0) return;
    const nonTow = ["winch", "tire", "jump"].includes(form.serviceType);
    if (!nonTow && (form.miles === "" || !Number.isFinite(Number(form.miles)) || Number(form.miles) < 0)) return;
    try {
      sessionStorage.setItem("tp.portal.quote.v2", JSON.stringify({
        version: 2, createdAt: Date.now(), vehicleType: form.vehicleType, serviceType: form.serviceType,
        miles: nonTow ? 0 : Number(form.miles), hitchType: form.hitchType, length: form.length,
        tpg: form.liveTPG, equipment: form.dispatchType, breakdown: form.tpgBreakdown
      }));
      window.location.assign(nonTow ? "../legacy/nontow.html?verification=1" : "../legacy/home.html?verification=1");
    } catch { setCopyStatus("Unable to transfer verification data. Use manual quote entry."); }
  };

  const sendToSpecialty = () => {
    if (!form.vehicleType || !["tow", "split-tow"].includes(form.serviceType) || !(form.liveTPG > 0) || !Number.isFinite(form.liveTPG) || form.miles === "" || !Number.isFinite(Number(form.miles)) || Number(form.miles) < 0) return;
    try {
      sessionStorage.setItem("tp.portal.specialty.v1", JSON.stringify({version: 1, createdAt: Date.now(), vehicleType: form.vehicleType, serviceType: form.serviceType, miles: Number(form.miles), tpg: form.liveTPG, equipment: form.dispatchType}));
      window.location.assign("../specialty.html?verification=1");
    } catch { setCopyStatus("Unable to transfer VCR data. Open Specialty Workspace for manual pricing."); }
  };

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(form.script);
      setCopyStatus("Copied");
      window.setTimeout(() => setCopyStatus(""), 1800);
    } catch {
      setCopyStatus("Copy failed");
    }
  };

  const showAirBrakes =
    ["hd", "md-rv", "hd-rv", "diesel-pusher-rv"].includes(form.vehicleType);
  const showBrakesLocked = form.axlesRolling === "No";
  const showSplitTowFields =
    form.vehicleType === "semi-combination" || form.serviceType === "split-tow";
  const showStandaloneTrailerLoaded =
    form.vehicleType === "semi-trailer";
  const isTravelTrailer =
    form.vehicleType === "travel-trailer" ||
    form.aiSubtype === "Travel Trailer" ||
    form.aiCategory === "RV Trailer";
  const isMotorhomeType =
    ["md-rv", "hd-rv", "diesel-pusher-rv"].includes(form.vehicleType) ||
    form.aiCategory === "Motorhome";
  const showMotorhomeClassSelector =
    ["md-rv", "hd-rv"].includes(form.vehicleType);

  return (
    <div className="verification-layout">
      <section className="card verification-panel">
        <div className="section-heading">
          <div>
            <p className="section-eyebrow">Primary workflow</p>
            <h2>Dispatch Verification</h2>
          </div>
          <div className={`status-pill status-pill--${decodeStatus}`}>
            {decodeStatus === "loading" && "Decoding VIN..."}
            {decodeStatus === "success" && "VIN decoded"}
            {decodeStatus === "error" && "VIN lookup failed"}
            {decodeStatus === "idle" && "Ready"}
          </div>
        </div>

        <div className="field-grid">
          <div className="field-group field-group--wide">
            <label htmlFor="vin">VIN</label>
            <input
              id="vin"
              value={form.vin}
              onChange={(e) => {
                const vin = e.target.value.toUpperCase().trim();
                update("vin", vin);
                if (vin.length === 17) {
                  handleVINDecode(vin);
                }
              }}
              placeholder="Optional 17-digit VIN"
            />
          </div>

          <div className="field-group field-group--wide">
            <label htmlFor="unitDescription">Unit Description</label>
            <input
              id="unitDescription"
              value={form.unitDescription}
              onChange={(e) => update("unitDescription", e.target.value)}
              placeholder="Optional: 40ft diesel pusher motorhome, sleeper tractor, flatbed trailer, etc."
            />
          </div>

          <div className="field-group">
            <label htmlFor="serviceType">Service Type</label>
            <select
              id="serviceType"
              value={form.serviceType}
              onChange={(e) => update("serviceType", e.target.value)}
            >
              {renderOptions(SELECT_OPTIONS.serviceType)}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="vehicleType">Vehicle Type</label>
            <select
              id="vehicleType"
              value={form.vehicleType}
              onChange={(e) => update("vehicleType", e.target.value)}
            >
              {renderOptions(SELECT_OPTIONS.vehicleType)}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="sceneType">Scene Type</label>
            <select
              id="sceneType"
              value={form.sceneType}
              onChange={(e) => update("sceneType", e.target.value)}
            >
              {renderOptions(SELECT_OPTIONS.sceneType)}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="miles">Miles</label>
            <input
              id="miles"
              type="number"
              value={form.miles}
              onChange={(e) => update("miles", e.target.value)}
              placeholder="0"
            />
          </div>

          {!showSplitTowFields && (
            <>
              {showStandaloneTrailerLoaded && (
                <>
                  <div className="field-group">
                    <label htmlFor="trailerLoaded">Loaded</label>
                    <select
                      id="trailerLoaded"
                      value={form.trailerLoaded}
                      onChange={(e) => update("trailerLoaded", e.target.value)}
                    >
                      {renderOptions(SELECT_OPTIONS.yesNo)}
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="trailerWeight">Load Weight</label>
                    <input
                      id="trailerWeight"
                      value={form.trailerWeight}
                      onChange={(e) => update("trailerWeight", e.target.value)}
                      disabled={form.trailerLoaded !== "Yes"}
                      placeholder={form.trailerLoaded === "Yes" ? "Only when loaded" : "Disabled until trailer is loaded"}
                    />
                  </div>
                </>
              )}

              <div className="field-group">
                <label htmlFor="height">Height</label>
                <input
                  id="height"
                  value={form.height}
                  onChange={(e) => update("height", e.target.value)}
                  placeholder="Feet"
                />
              </div>

              <div className="field-group">
                <label htmlFor="length">Length</label>
                <input
                  id="length"
                  value={form.length}
                  onChange={(e) => update("length", e.target.value)}
                  placeholder={form.aiLengthHint || "Feet"}
                />
              </div>

              {showMotorhomeClassSelector && (
                <div className="field-group">
                  <label htmlFor="motorhomeClass">Motorhome Class</label>
                  <select
                    id="motorhomeClass"
                    value={form.motorhomeClass}
                    onChange={(e) => update("motorhomeClass", e.target.value)}
                  >
                    {renderOptions(SELECT_OPTIONS.motorhomeClass)}
                  </select>
                </div>
              )}

              {isTravelTrailer && (
                <>
                  <div className="field-group">
                    <label htmlFor="hitchType">Hitch Type</label>
                    <select
                      id="hitchType"
                      value={form.hitchType}
                      onChange={(e) => update("hitchType", e.target.value)}
                    >
                      {renderOptions(SELECT_OPTIONS.hitchType)}
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="numberOfAxles">Axle Count</label>
                    <input
                      id="numberOfAxles"
                      value={form.numberOfAxles}
                      onChange={(e) => update("numberOfAxles", e.target.value)}
                      placeholder="1, 2, 3, etc."
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="trailerHasPower">Has Power</label>
                    <select
                      id="trailerHasPower"
                      value={form.trailerHasPower}
                      onChange={(e) => update("trailerHasPower", e.target.value)}
                    >
                      {renderOptions(SELECT_OPTIONS.yesNo)}
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="trailerSlidesIn">Slides In</label>
                    <select
                      id="trailerSlidesIn"
                      value={form.trailerSlidesIn}
                      onChange={(e) => update("trailerSlidesIn", e.target.value)}
                    >
                      {renderOptions(SELECT_OPTIONS.yesNo)}
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="trailerJacksLowered">Jacks Lowered</label>
                    <select
                      id="trailerJacksLowered"
                      value={form.trailerJacksLowered}
                      onChange={(e) => update("trailerJacksLowered", e.target.value)}
                    >
                      {renderOptions(SELECT_OPTIONS.yesNo)}
                    </select>
                  </div>
                </>
              )}

              {isMotorhomeType && (
                <div className="field-group">
                  <label htmlFor="motorhomeSlidesIn">Slides In</label>
                  <select
                    id="motorhomeSlidesIn"
                    value={form.motorhomeSlidesIn}
                    onChange={(e) => update("motorhomeSlidesIn", e.target.value)}
                  >
                    {renderOptions(SELECT_OPTIONS.yesNo)}
                  </select>
                </div>
              )}

              <div className="field-group">
                <label htmlFor="axlesRolling">Axles Rolling</label>
                <select
                  id="axlesRolling"
                  value={form.axlesRolling}
                  onChange={(e) => update("axlesRolling", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="spareTireAvailable">Spare Tire Available</label>
                <select
                  id="spareTireAvailable"
                  value={form.spareTireAvailable}
                  onChange={(e) => update("spareTireAvailable", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="frontTireCondition">Front Tire</label>
                <select
                  id="frontTireCondition"
                  value={form.frontTireCondition}
                  onChange={(e) => update("frontTireCondition", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.tireCondition)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="rearTireCondition">Rear Tire</label>
                <select
                  id="rearTireCondition"
                  value={form.rearTireCondition}
                  onChange={(e) => update("rearTireCondition", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.tireCondition)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="steerAxleDamage">Steer Axle Damage</label>
                <select
                  id="steerAxleDamage"
                  value={form.steerAxleDamage}
                  onChange={(e) => update("steerAxleDamage", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="driveAxleDamage">Drive Axle Damage</label>
                <select
                  id="driveAxleDamage"
                  value={form.driveAxleDamage}
                  onChange={(e) => update("driveAxleDamage", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="tagAxleDamage">Tag Axle Damage</label>
                <select
                  id="tagAxleDamage"
                  value={form.tagAxleDamage}
                  onChange={(e) => update("tagAxleDamage", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="suspensionDamage">Suspension Damage</label>
                <select
                  id="suspensionDamage"
                  value={form.suspensionDamage}
                  onChange={(e) => update("suspensionDamage", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="canRollInNeutral">Can Roll In Neutral / Driveline Disconnected</label>
                <select
                  id="canRollInNeutral"
                  value={form.canRollInNeutral}
                  onChange={(e) => update("canRollInNeutral", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              {showBrakesLocked && (
                <div className="field-group">
                  <label htmlFor="brakesLocked">Brakes Locked</label>
                  <input
                    id="brakesLocked"
                    value={form.brakesLocked}
                    onChange={(e) => update("brakesLocked", e.target.value)}
                  />
                </div>
              )}

              {showAirBrakes && (
                <div className="field-group">
                  <label htmlFor="airBrakes">Air Brakes</label>
                  <input
                    id="airBrakes"
                    value={form.airBrakes}
                    onChange={(e) => update("airBrakes", e.target.value)}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {showSplitTowFields && (
          <div className="split-layout">
            <div className="subcard">
              <h3>Tractor</h3>

              <div className="field-group">
                <label htmlFor="tractorFrontTire">Front Tire</label>
                <select
                  id="tractorFrontTire"
                  value={form.tractorFrontTire}
                  onChange={(e) => update("tractorFrontTire", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.tireCondition)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="tractorRearTire">Rear Tire</label>
                <select
                  id="tractorRearTire"
                  value={form.tractorRearTire}
                  onChange={(e) => update("tractorRearTire", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.tireCondition)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="tractorFrontAxleRolling">Front Axle Rolling</label>
                <select
                  id="tractorFrontAxleRolling"
                  value={form.tractorFrontAxleRolling}
                  onChange={(e) => update("tractorFrontAxleRolling", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="tractorRearAxleRolling">Rear Axle Rolling</label>
                <select
                  id="tractorRearAxleRolling"
                  value={form.tractorRearAxleRolling}
                  onChange={(e) => update("tractorRearAxleRolling", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="tractorHeight">Height</label>
                <input
                  id="tractorHeight"
                  value={form.tractorHeight}
                  onChange={(e) => update("tractorHeight", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="tractorWindFairing">Wind Fairing</label>
                <select
                  id="tractorWindFairing"
                  value={form.tractorWindFairing}
                  onChange={(e) => update("tractorWindFairing", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>
            </div>

            <div className="subcard">
              <h3>Trailer</h3>

              <div className="field-group">
                <label htmlFor="trailerFrontTire">Front Tire</label>
                <select
                  id="trailerFrontTire"
                  value={form.trailerFrontTire}
                  onChange={(e) => update("trailerFrontTire", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.tireCondition)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="trailerRearTire">Rear Tire</label>
                <select
                  id="trailerRearTire"
                  value={form.trailerRearTire}
                  onChange={(e) => update("trailerRearTire", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.tireCondition)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="trailerAxlesRolling">Axles Rolling</label>
                <select
                  id="trailerAxlesRolling"
                  value={form.trailerAxlesRolling}
                  onChange={(e) => update("trailerAxlesRolling", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="trailerHeight">Height</label>
                <input
                  id="trailerHeight"
                  value={form.trailerHeight}
                  onChange={(e) => update("trailerHeight", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="trailerLoaded">Loaded</label>
                <select
                  id="trailerLoaded"
                  value={form.trailerLoaded}
                  onChange={(e) => update("trailerLoaded", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="trailerCanChainAxle">Can Chain Axle</label>
                <select
                  id="trailerCanChainAxle"
                  value={form.trailerCanChainAxle}
                  onChange={(e) => update("trailerCanChainAxle", e.target.value)}
                >
                  {renderOptions(SELECT_OPTIONS.yesNo)}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="trailerWeight">Load Weight</label>
                <input
                  id="trailerWeight"
                  value={form.trailerWeight}
                  onChange={(e) => update("trailerWeight", e.target.value)}
                  disabled={form.trailerLoaded !== "Yes"}
                  placeholder={form.trailerLoaded === "Yes" ? "Only when loaded" : "Disabled until trailer is loaded"}
                />
              </div>
            </div>
          </div>
        )}

        <div className="action-row">
          <button type="button" onClick={copyScript}>
            Copy Verification Notes
          </button>
          <button type="button" className="button-secondary" onClick={() => setTab("rate")}>
            Open Rate Calculator
          </button>
          <button type="button" onClick={sendToQuote} disabled={!form.vehicleType || !form.serviceType || !(form.liveTPG > 0) || (!["winch", "tire", "jump"].includes(form.serviceType) && (form.miles === "" || !Number.isFinite(Number(form.miles)) || Number(form.miles) < 0))}>
            Continue to Quote &amp; Coverage
          </button>
          <button type="button" onClick={sendToSpecialty} disabled={!form.vehicleType || !["tow", "split-tow"].includes(form.serviceType) || !(form.liveTPG > 0) || form.miles === "" || !Number.isFinite(Number(form.miles)) || Number(form.miles) < 0}>Continue to Specialty Quote</button>
          {copyStatus && <span className="helper-text">{copyStatus}</span>}
        </div>
      </section>

      <aside className="card verification-output">
        <div className="section-heading">
          <div>
            <p className="section-eyebrow">Live output</p>
            <h2>Verification Notes</h2>
          </div>
          <div className="summary-stack">
            <span className="summary-chip">TPG ${form.liveTPG}</span>
            <span className="summary-chip">{form.dispatchType || "No equipment yet"}</span>
          </div>
        </div>

        <div className="summary-list">
          <div className="summary-item">
            <span>Profile</span>
            <strong>{form.aiSubtype || form.aiCategory || "Pending"}</strong>
          </div>
          <div className="summary-item">
            <span>Wheel Lift</span>
            <strong>{form.wheelLiftDecision || "Pending"}</strong>
          </div>
          <div className="summary-item">
            <span>Vendor</span>
            <strong>{form.vendorType || "Pending"}</strong>
          </div>
          <div className="summary-item">
            <span>Reason</span>
            <strong>{form.equipmentReason || "Pending"}</strong>
          </div>
          <div className="summary-item">
            <span>Flags</span>
            <strong>{form.smartFlags.length || 0}</strong>
          </div>
        </div>

        <textarea className="script-output" value={form.script} readOnly />
      </aside>
    </div>
  );
}
