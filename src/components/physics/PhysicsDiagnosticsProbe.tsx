"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useRapier } from "@react-three/rapier";
import { useSimStore } from "@/store/useSimStore";

export function PhysicsDiagnosticsProbe() {
  const { world } = useRapier();
  const lastPollTimeRef = useRef(0);
  const initialReadRef = useRef(false);

  useFrame((state) => {
    if (!world) {
      return;
    }

    const now = state.clock.elapsedTime;
    const diagnosticsOpen =
      useSimStore.getState().diagnosticsOpen;
    const shouldPoll =
      !initialReadRef.current ||
      (diagnosticsOpen && now - lastPollTimeRef.current >= 0.25);

    if (!shouldPoll) {
      return;
    }

    initialReadRef.current = true;
    lastPollTimeRef.current = now;

    const totalBodies = world.bodies.len();
    const totalColliders = world.colliders.len();
    let activeBodies = 0;
    world.bodies.forEach((body) => {
      if (
        body.isEnabled() &&
        !body.isSleeping() &&
        body.isDynamic()
      ) {
        activeBodies += 1;
      }
    });

    useSimStore.getState().updatePhysicsDiagnostics({
      rapierTotalBodies: totalBodies,
      rapierActiveBodies: activeBodies,
      rapierColliders: totalColliders,
    });
  });

  return null;
}
