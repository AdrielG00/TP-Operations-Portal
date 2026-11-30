export function getTPG(vehicleType, miles, options = {}) {
  miles = Number(miles) || 0;

  const {
    serviceType = "tow",
    isSplitTow = false,
    specialty = false,
    laborCount = 0,
    hitchType = "",
    length = 0
  } = options;

  const normalizedHitchType = (hitchType || "").toString().trim().toLowerCase();
  const normalizedLength = Number(length) || 0;

  let effectiveVehicleType = vehicleType;

  if (vehicleType === "travel-trailer") {
    if (normalizedHitchType === "ball") {
      effectiveVehicleType = "md";
    } else if (
      normalizedHitchType === "fifth wheel" ||
      normalizedHitchType === "5th wheel" ||
      normalizedHitchType === "gooseneck"
    ) {
      effectiveVehicleType = normalizedLength > 30 ? "hd-rv" : "md-rv";
    } else {
      return 0;
    }
  }

  let base = 0;

  if (serviceType === "winch") {
    switch (effectiveVehicleType) {
      case "hd":
      case "hd-rv":
      case "diesel-pusher-rv":
      case "semi-combination":
      case "truck-or-trailer-only":
      case "tractor":
      case "semi-trailer":
        base = 250;
        break;
      case "ld":
      case "md":
      case "md-rv":
      default:
        base = 150;
        break;
    }
  } else if (serviceType === "tire" || serviceType === "jump") {
    base = 150;
  } else {
    switch (effectiveVehicleType) {
      case "ld":
        base = miles * 3 + 50;
        break;
      case "md":
        base = miles * 4.5 + 125;
        break;
      case "hd":
      case "tractor":
      case "semi-trailer":
      case "truck-or-trailer-only":
        base = miles * 5.5 + 150;
        break;
      case "md-rv":
        base = miles * 5 + 250;
        break;
      case "hd-rv":
        base = miles * 7 + 250;
        break;
      case "diesel-pusher-rv":
        base = miles * 7 + 350;
        break;
      case "semi-combination":
        base = miles * 7.5 + 250;
        break;
      default:
        return 0;
    }
  }

  if ((serviceType === "split-tow" || isSplitTow) && serviceType !== "winch" && serviceType !== "tire" && serviceType !== "jump") {
    const hdBase = miles * 5.5 + 150;
    base = hdBase * 2;
  }

  if (specialty && serviceType !== "winch" && serviceType !== "tire" && serviceType !== "jump") {
    base = base * 1.65;
  }

  base += Number(laborCount || 0) * 150;

  return Math.round(base);
}