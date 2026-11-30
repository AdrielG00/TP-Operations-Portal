import { useState, useEffect } from "react";
import { getTPG } from "../utils/tpg";

export default function RateCalculator() {
  const [vehicleType, setVehicleType] = useState("");
  const [serviceType, setServiceType] = useState("tow");
  const [miles, setMiles] = useState("");
  const [laborCount, setLaborCount] = useState("0");
  const [hitchType, setHitchType] = useState("");
  const [length, setLength] = useState("");
  const [tpg, setTpg] = useState(0);

  const isTravelTrailer = vehicleType === "travel-trailer";

  useEffect(() => {
    let stored;
    try { stored = JSON.parse(localStorage.getItem("verificationData")); } catch { stored = null; }

    if (stored) {
      if (stored.vehicleType) setVehicleType(["tractor", "semi-trailer"].includes(stored.vehicleType) ? "truck-or-trailer-only" : stored.vehicleType);
      if (stored.serviceType) setServiceType(stored.serviceType);
      if (stored.miles !== undefined && stored.miles !== null) setMiles(stored.miles);
      if (stored.verificationTPG) setTpg(stored.verificationTPG);
      if (stored.hitchType) setHitchType(stored.hitchType);
      if (stored.length) setLength(stored.length);
    }
  }, []);

  useEffect(() => {
    if (!isTravelTrailer) {
      setHitchType("");
      setLength("");
    }
  }, [isTravelTrailer]);

  const calculate = () => {
    const result = getTPG(vehicleType, miles, {
      serviceType,
      laborCount: Number(laborCount) || 0,
      isSplitTow: serviceType === "split-tow",
      hitchType,
      length: Number(length) || 0
    });

    setTpg(result);
  };

  return (
    <div className="container">
      <h2>Rate Calculator</h2>

      <div className="card">
        <label>Service Type</label>
        <select value={serviceType} onChange={(e) => setServiceType(e.target.value)}>
          <option value="tow">Tow</option>
          <option value="split-tow">Split Tow</option>
          <option value="winch">Winch</option>
          <option value="tire">Tire</option>
          <option value="jump">Jump Start</option>
        </select>

        <label>Vehicle Type</label>
        <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
          <option value="">Select</option>
          <option value="ld">LD</option>
          <option value="md">MD</option>
          <option value="hd">HD</option>
          <option value="md-rv">Motorhome MD</option>
          <option value="hd-rv">Motorhome HD</option>
          <option value="diesel-pusher-rv">Diesel Pusher</option>
          <option value="travel-trailer">Travel Trailer</option>
          <option value="semi-combination">Semi</option>
          <option value="truck-or-trailer-only">Truck/Trailer</option>
        </select>

        {isTravelTrailer && (
          <>
            <label>Hitch Type</label>
            <select value={hitchType} onChange={(e) => setHitchType(e.target.value)}>
              <option value="">Select</option>
              <option value="Ball">Ball</option>
              <option value="Fifth Wheel">Fifth Wheel</option>
              <option value="Gooseneck">Gooseneck</option>
            </select>

            <label>Length</label>
            <input
              type="number"
              value={length}
              onChange={(e) => setLength(e.target.value)}
              placeholder="Feet"
            />
          </>
        )}

        <label>Miles</label>
        <input
          type="number"
          value={miles}
          onChange={(e) => setMiles(e.target.value)}
        />

        <label>Labor Units</label>
        <input
          type="number"
          min="0"
          value={laborCount}
          onChange={(e) => setLaborCount(e.target.value)}
        />

        <button onClick={calculate}>
          Calculate TPG
        </button>
      </div>

      <div className="card">
        <h3>TPG</h3>
        <p>${tpg}</p>
      </div>
    </div>
  );
}