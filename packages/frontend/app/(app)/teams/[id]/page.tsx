"use client";
import { useParams } from "next/navigation";
import { TeamWorkspace } from "./TeamWorkspace";
import "./team.css";

export default function TeamPage() {
  const { id } = useParams<{ id: string }>();
  return <TeamWorkspace key={id} teamId={id} />;
}
