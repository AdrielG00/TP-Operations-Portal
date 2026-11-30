import axios from "axios";
import { inferVehicleProfile } from "./dispatchIntelligence";

export async function decodeVIN(vin) {
  try {
    const res = await axios.get(
      `https://vpic.nhtsa.dot.gov/api/vehicles/decodevin/${vin}?format=json`
    );

    const results = res.data.Results;
    const normalize = (str) => (str || "").toLowerCase().trim();

    const get = (field) => {
      const found = results.find(
        (result) => normalize(result.Variable) === normalize(field) && result.Value
      );
      return found?.Value || "";
    };

    const getMulti = (fields) => {
      for (const field of fields) {
        const found = results.find(
          (result) => normalize(result.Variable).includes(normalize(field)) && result.Value
        );
        if (found?.Value) return found.Value;
      }
      return "";
    };

    const getGVWR = () => {
      const found = results.find(
        (result) =>
          normalize(result.Variable).includes("gvwr") ||
          normalize(result.Variable).includes("gross vehicle weight")
      );
      return found?.Value || "";
    };

    const make = get("Make");
    const model = get("Model");
    const year = get("Model Year");
    const body = get("Body Class");
    const fuel = getMulti(["fuel"]);
    const numberOfAxles = getMulti(["number of axles", "axle"]);
    const driveType = getMulti(["drive type"]);
    const cabType = getMulti(["cab type", "cab body type"]);
    const trailerBodyType = getMulti(["trailer body type"]);
    const vehicleDescriptor = getMulti(["vehicle descriptor"]);

    let gvwrFrom = 0;
    let gvwrTo = 0;
    let gvwrClass = "";
    const gvwrRaw = getGVWR();

    if (gvwrRaw) {
      const matches = gvwrRaw.match(/\d{1,3}(?:,\d{3})*/g);

      if (matches) {
        let numbers = matches.map((match) => parseInt(match.replace(/,/g, ""), 10));
        numbers = numbers.filter((value) => value > 1000);

        if (numbers.length) {
          gvwrFrom = Math.min(...numbers);
          gvwrTo = Math.max(...numbers);
        }
      }

      const classMatch = gvwrRaw.match(/class\s*(\d)/i);
      if (classMatch) {
        gvwrClass = `Class ${classMatch[1]}`;
      }
    }

    let weightClass = "";
    if (gvwrTo) {
      if (gvwrTo > 26000) weightClass = "HD";
      else if (gvwrTo > 9000) weightClass = "MD";
      else weightClass = "LD";
    }

    const profile = inferVehicleProfile({
      make,
      model,
      body,
      fuel,
      gvwrTo,
      numberOfAxles,
      driveType,
      cabType,
      trailerBodyType
    });

    const gvwrDisplay =
      gvwrFrom && gvwrTo ? `${gvwrFrom} - ${gvwrTo}` : gvwrTo ? `${gvwrTo}` : "";

    return {
      make,
      model,
      year,
      body,
      fuel,
      gvwrFrom,
      gvwrTo,
      gvwrDisplay,
      gvwrClass,
      weightClass,
      detectedType: profile.detectedType,
      numberOfAxles,
      driveType,
      cabType,
      trailerBodyType,
      vehicleDescriptor,
      aiCategory: profile.category,
      aiSubtype: profile.subtype,
      aiAxles: profile.axles,
      aiConfiguration: profile.configuration,
      aiConfidence: profile.confidence,
      aiRequiresExtendedReach: profile.requiresExtendedReach ? "Yes" : "No",
      aiLengthHint: profile.lengthHint,
      aiLengthConfidence: profile.lengthConfidence,
      aiReasonTrail: profile.reasons
    };
  } catch (err) {
    console.error("VIN Decode Error:", err);
    return null;
  }
}
