/** Drawn stand-ins for a real screen and camera. Sizes follow the stage they sit on. */

const DAYS = [
  { day: "Mon", task: "Taste the new filter roast", tone: "bg-[#f3c9b2]" },
  { day: "Tue", task: "Print menus", tone: "bg-[#c9d8f5]" },
  { day: "Wed", task: "Train the morning crew", tone: "bg-[#d3e7bd]" },
  { day: "Thu", task: "Friends and family night", tone: "bg-[#f6dd8e]" },
  { day: "Fri", task: "Doors open, 8 am", tone: "bg-[#d92b1c] text-white" },
];

export function SampleScreen() {
  return (
    <div className="flex size-full bg-white text-[1.7cqw] text-[#23262b]">
      <div className="flex w-[21%] flex-col gap-[1.4cqw] bg-[#f0f1f3] p-[2cqw]">
        <span className="font-semibold">Corner Café</span>
        {["Opening week", "Suppliers", "Rota", "Budget"].map((item, index) => (
          <span key={item} className={index === 0 ? "font-semibold" : "text-[#6a7078]"}>
            {item}
          </span>
        ))}
      </div>
      <div className="flex-1 p-[3cqw]">
        <p className="text-[3.6cqw] leading-none font-semibold tracking-tight">Opening week</p>
        <ul className="mt-[2.4cqw] space-y-[1cqw]">
          {DAYS.map(({ day, task, tone }) => (
            <li key={day} className="flex items-center gap-[2cqw]">
              <span className="w-[4.5cqw] text-[#6a7078]">{day}</span>
              <span className={`rounded-[0.7cqw] px-[1.4cqw] py-[1cqw] font-medium ${tone}`}>
                {task}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function SampleCamera() {
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className="size-full">
      <rect width="320" height="180" fill="#e9b44c" />
      <rect x="28" y="0" width="62" height="96" fill="#fbe6b4" />
      <path d="M59 0V96M28 46H90" stroke="#e9b44c" strokeWidth="4" />
      <path d="M84 180c4-40 34-56 76-56s72 16 76 56z" fill="#23425c" />
      <path d="M144 104h32v24a16 13 0 0 1-32 0z" fill="#8c5535" />
      <path
        d="M116 74c-6-40 18-58 44-58s52 16 46 60c-2 16 8 30 6 44-16 6-88 6-104 0-2-14 10-28 8-46z"
        fill="#241a18"
      />
      <ellipse cx="160" cy="77" rx="31" ry="37" fill="#a5673f" />
      <path
        d="M127 72c6-26 24-32 42-30 14 2 22 14 24 30-14-2-24-8-30-18-8 10-20 16-36 18z"
        fill="#241a18"
      />
      <circle cx="148" cy="80" r="3.4" fill="#241a18" />
      <circle cx="173" cy="80" r="3.4" fill="#241a18" />
      <path
        d="M149 95q11 10 23 0"
        fill="none"
        stroke="#fff"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
