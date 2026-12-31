import type { Group } from "./types";

export function visibleGroup(group: Group, wallet: string | null) {
  const demo = group.id.startsWith("demo_");
  const member = Boolean(wallet && group.members.includes(wallet));
  if (demo || member) return group;
  return {
    id: group.id,
    name: group.name,
    owner: group.owner,
    members: group.members,
    createdAt: group.createdAt,
  };
}
