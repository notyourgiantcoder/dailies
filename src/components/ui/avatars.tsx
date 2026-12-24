import { colorFor, initialsOf, type Person } from "@/lib/team";

/** One person's picture, or their initials on their colour. */
export function Avatar({
  person,
  size = 32,
  ring,
}: {
  person: Person;
  size?: number;
  /** A coloured ring, used to show who is editing live. */
  ring?: string;
}) {
  const style = {
    width: size,
    height: size,
    boxShadow: ring ? `0 0 0 2px var(--panel), 0 0 0 4px ${ring}` : "0 0 0 2px var(--panel)",
  };
  return person.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- Clerk's pictures are already sized.
    <img
      src={person.imageUrl}
      alt=""
      title={person.name}
      style={style}
      className="shrink-0 rounded-full bg-hover object-cover"
    />
  ) : (
    <span
      title={person.name}
      style={{ ...style, background: colorFor(person.userId), fontSize: size * 0.38 }}
      className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
    >
      {initialsOf(person.name)}
    </span>
  );
}

/** A few faces, overlapping, then "+3" for the rest. */
export function AvatarStack({
  people,
  most = 4,
  size = 30,
  rings = false,
}: {
  people: (Person & { color?: string })[];
  most?: number;
  size?: number;
  rings?: boolean;
}) {
  const shown = people.slice(0, most);
  const rest = people.length - shown.length;
  return (
    <span className="flex items-center">
      {shown.map((person, index) => (
        <span key={person.userId || index} className={index > 0 ? "-ml-2" : ""}>
          <Avatar person={person} size={size} ring={rings ? person.color : undefined} />
        </span>
      ))}
      {rest > 0 && (
        <span
          style={{ width: size, height: size }}
          className="-ml-2 grid place-items-center rounded-full bg-hover text-xs font-semibold text-soft shadow-[0_0_0_2px_var(--panel)]"
        >
          +{rest}
        </span>
      )}
    </span>
  );
}
