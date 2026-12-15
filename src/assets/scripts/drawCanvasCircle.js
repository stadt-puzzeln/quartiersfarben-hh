import destination from "@turf/destination";
import { getViewportCenterLngLat } from "$lib/geo/viewportAnalysisCenter.js";

export default function (map, canvas, circleRadius) {
  const center = getViewportCenterLngLat(map);
  const cooUp = destination(center, circleRadius, 90, {
    units: "meters",
  }).geometry.coordinates;
  const rightPoints = map.project(cooUp);
  const centerPoints = map.project(center);
  const radius = rightPoints.x - centerPoints.x;
  const cx = centerPoints.x;
  const cy = centerPoints.y;

  const { width, height } = map.getContainer().getBoundingClientRect();
  const ctx = canvas.getContext("2d");
  canvas.width = width;
  canvas.height = height;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.moveTo(0, 0);
  ctx.lineTo(width, 0);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.lineTo(0, 0);
  ctx.closePath();

  ctx.moveTo(cx - width / 4, cy - height / 4);
  ctx.arc(cx, cy, radius, 0, 2 * Math.PI, true);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.strokeStyle = "rgba(255,255,255,0)";
  ctx.lineWidth = 0.1;
  ctx.fill();
  ctx.stroke();
  ctx.closePath();

  // Double-dashed ring (M3 design): white dashes on the edge, ink dashes just outside.
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, 2 * Math.PI, true);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius + 4, 0, 2 * Math.PI, true);
  ctx.strokeStyle = "#1b1b1b";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, 2 * Math.PI, true);
  ctx.fillStyle = "#fff";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, 2 * Math.PI, true);
  ctx.fillStyle = "#1b1b1b";
  ctx.fill();
}
