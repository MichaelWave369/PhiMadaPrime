// Recovered from 27f6709a. The shared Desk owns selection, status and evidence.
import React from "react";
import "./foundry-floor.css";

const COLORS = ["cyan", "gold", "violet", "mint", "peach", "blue"];
function Star({ index }) {
  return <span className={"desk-avatar " + COLORS[index % COLORS.length]} aria-hidden="true">
    <span className="avatar-head"><span className="avatar-eyes" /></span>
    <span className="avatar-shirt" />
  </span>;
}

export function FoundryScene({position,ciGreen,ciFailed}){
  return (
      <span className="desk-scene">
        {ciGreen && <span className="observed-speech">CI observed green ✓</span>}
        {ciFailed && <span className="observed-speech observed-fail">CI failure observed</span>}
        <span className="desk-monitor"><span className="screen-lines">
          <i /><i /><i /><i /></span><span className="screen-small">Φ</span></span>
        <span className="desk-table"><span className="desk-drawer" /><span className="desk-lamp" /></span>
        <Star index={position} />
      </span>
  );
}

export function FoundryFloor({stations,floor,wing,working,hasPlan,observedPrs,onRoom,renderProject}){
  const count=stations.filter(Boolean).length;
  const row=start=>Array.from({length:6},(_,i)=>
    <React.Fragment key={start+i}>{renderProject(stations[start+i],start+i,true)}</React.Fragment>);
  return (
    <div className={"office office-wing-" + wing}>
      <div className="office-wall">
        <div className="light-string" aria-hidden="true">
          {Array.from({ length: 22 }, (_, n) =>
            <span key={n} style={{ animationDelay: n * 0.12 + "s" }} />)}
        </div>
        <div className="wall-brand" aria-hidden="true">Φ</div>
        <div className="priority-board">
          <div className="board-title">✦ COMMAND BULLETIN ✦</div>
          <div className="board-message">{hasPlan
            ? "Review proposals available. Select a desk for next jobs."
            : "Import Agentora audit + plan for evidence-backed job proposals."}</div>
        </div>
        <div className="wall-framed" aria-hidden="true"><span>Φ</span><small>ENTER THE FIELD</small></div>
      </div>
      <div className="office-floor">
        <div className="deck-caption"><span>DECK {String(floor).padStart(2, "0")}</span>
          <span>{count} PROJECTS / {stations.length} DESKS</span></div>
        <div className="desk-grid">
          {row(0)}
        </div>
        <div className="middle-bay">
          {observedPrs > 0 && <div className="observed-courier"
            title="Decorative response to observed open GitHub PRs, not an active worker">
            <span className="courier-label">PRs OBSERVED</span><Star index={2} />
          </div>}
          <div className="lounge-zone" aria-hidden="true">
            <span className="lounge-label">BREAK ROOM</span>
            <div className="couch-back">Φ <span className="couch-pillow" /></div>
            <div className="couch-bottom" />
            <div className="coffee-table">☕</div>
          </div>
          <button type="button" className="command-center" aria-label="Open ThinkTank from Fleet Control" onClick={()=>onRoom("ThinkTank")}>
            <span className="command-screens">
              <span className="command-screen"><span>STATUS</span><i /><i /><i /></span>
              <span className="command-screen main-screen">Φ</span>
              <span className="command-screen"><span>VERIFY</span><i /><i /><i /></span>
            </span>
            <span className="chief-avatar" aria-hidden="true"><i /><b /></span>
            <span className="control-counter">Φ &nbsp; FLEET CONTROL &nbsp; Φ
              <small>{working?"WORKING OFFICE • LOCAL":"OPERATIONS • READ ONLY"}</small></span>
          </button>
          <button type="button" className="coffee-zone" aria-label="Open Φ World from the arcade" onClick={()=>onRoom("Φ World")}>
            <span className="coffee-label">COFFEE • NO AUTO MERGES</span>
            <span className="arcade-roof">Φ ARCADE</span>
            <span className="arcade-screen">★<i>▣</i></span>
            <span className="arcade-bottom">● ●</span>
            <span className="potted-plant">♣</span>
          </button>
        </div>
        <div className="desk-grid">
          {row(6)}
        </div>
        <div className="office-rug" aria-hidden="true">Φ</div>
      </div>
    </div>
  );
}
