const WarningIcon = ({
  height = "20",
  width = "20",
  color = "#F55D5D",
  className = "",
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={width}
    height={height}
    fill="none"
    className={className}
    viewBox="0 0 20 20"
  >
    <path
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      d="M10 7.445v4.25m-.004 2.549h.008M10 17.99H4.849c-2.95 0-4.183-2.107-2.754-4.682l2.652-4.776 2.5-4.487c1.513-2.728 3.995-2.728 5.508 0l5.152 9.271c1.428 2.575.187 4.683-2.755 4.683h-5.151v-.009Z"
    />
  </svg>
);
export default WarningIcon;
