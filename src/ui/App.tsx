import { useEffect, useState } from "react";
import { Credits } from "./Credits";
import { Home } from "./Home";
import { NameEmAll } from "./NameEmAll";
import { PickGame } from "./PickGame";
import { LearnGame } from "./LearnGame";
import { PlexusGame } from "./PlexusGame";
import { PlexusLearn } from "./PlexusLearn";
import { loadSettings, saveSettings, type Settings } from "./settings";

type Screen =
  | { name: "home" }
  | { name: "credits" }
  | { name: "play"; settings: Settings; run: number; only: string[] | null }
  | { name: "plexus"; settings: Settings };

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const home = () => setScreen({ name: "home" });
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const update = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
  };

  if (screen.name === "credits") return <Credits onBack={home} />;
  if (screen.name === "plexus") {
    const s = screen.settings;
    if (s.plexusMode === "learn") return <PlexusLearn plexusId={s.plexus} onExit={home} />;
    return (
      <PlexusGame plexusId={s.plexus} mode={s.plexusMode} limit={s.questions} autoNext={s.autoNext}
        showFacts={settings.showFacts !== false} onPrefs={(patch) => update({ ...settings, ...patch })} onExit={home} />
    );
  }
  if (screen.name === "play") {
    if (screen.settings.mode === "learn") return <LearnGame key={screen.run} settings={screen.settings} onExit={home} />;
    if (screen.settings.mode === "name") {
      return (
        <NameEmAll
          key={screen.run}
          settings={screen.settings}
          onExit={home}
          onReplay={() => setScreen({ ...screen, run: screen.run + 1 })}
        />
      );
    }
    return (
      <PickGame
        key={screen.run}
        settings={screen.settings}
        only={screen.only}
        onExit={home}
        onReplay={(only) => setScreen({ ...screen, run: screen.run + 1, only })}
        onPrefs={(patch) => update({ ...settings, ...patch })}
      />
    );
  }
  return (
    <Home
      settings={settings}
      onChange={update}
      onStart={() => setScreen({ name: "play", settings, run: 0, only: null })}
      onCredits={() => setScreen({ name: "credits" })}
      onPlexus={() => setScreen({ name: "plexus", settings })}
    />
  );
}
