import assert from "node:assert/strict";
import test from "node:test";
import {canAccessDashboardPath,getDefaultRedirectForSession,type AppSession,type AppUserRole} from "../src/lib/auth/session";
import {portalNavigation,portalModuleTabs} from "../src/lib/portal/navigation";
import {toPortalHref} from "../src/lib/portal/routes";
import {canAccessPortalPath} from "../src/lib/auth/session";

const roles:AppUserRole[]=["admin","ministries_general_leader","ministry_leader","ministry_subleader","cell_leader","cells_general_leader","network_coordinator","ebd_teacher","store_manager","member_common"];
// Independent current route contract. Passing this matrix proves composition and
// menu/guard agreement, not that every existing business grant is appropriate.
const matrix:Record<string,AppUserRole[]>={
  "/dashboard":["admin"],
  "/dashboard/members":["admin","cells_general_leader","network_coordinator"],
  "/dashboard/cells":["admin","cell_leader","cells_general_leader","network_coordinator"],
  "/dashboard/ministries":["admin","ministries_general_leader","ministry_leader","ministry_subleader"],
  "/dashboard/ebd":["admin","ebd_teacher"],
  "/dashboard/events":["admin","ministries_general_leader","ministry_leader","ebd_teacher","cells_general_leader","network_coordinator"],
  "/dashboard/calendar":["admin","ministries_general_leader","ministry_leader","ministry_subleader","cells_general_leader","network_coordinator","ebd_teacher","store_manager"],
  "/dashboard/store":["admin","store_manager"],
  "/dashboard/entrepreneurs":["admin"],
  "/dashboard/landing":["admin"],
  "/dashboard/transmission":["admin"],
  "/dashboard/finance":["admin"],
  "/dashboard/communication":["admin","ministries_general_leader","ministry_leader"],
};
test("all 1024 role subsets and four derived-capability states keep navigation and guards consistent",()=>{
  let checks=0;
  for(let bits=0;bits<2**roles.length;bits++)for(let flags=0;flags<4;flags++){
    const selected=roles.filter((_,index)=>bits&(1<<index));
    const session:AppSession={memberId:"audit",name:"Audit",email:"audit@example.test",source:"imported",roles:selected,canManageBroadcast:Boolean(flags&1),canManageMinistries:Boolean(flags&2)};
    const links=portalNavigation(session).flatMap(group=>group.items).flatMap(item=>[item,...portalModuleTabs(session,item.key)]);
    for(const [path,allowed] of Object.entries(matrix)){
      const expected=selected.some(role=>allowed.includes(role)) || (path==="/dashboard/transmission"&&Boolean(flags&1)) || (path==="/dashboard/ministries"&&Boolean(flags&2));
      assert.equal(canAccessDashboardPath(session,path),expected,`${selected.join("+")}:${flags}:${path}`);
      if(!["/dashboard","/dashboard/communication","/dashboard/finance"].includes(path))assert.equal(links.some(item=>item.href===toPortalHref(path)),expected,`navigation:${selected}:${flags}:${path}`);
      if(path!=="/dashboard")assert.equal(canAccessDashboardPath(session,path+"/resource"),expected,`nested:${selected}:${flags}:${path}`);
      if(path!=="/dashboard")assert.equal(canAccessPortalPath(session,toPortalHref(path)),expected,`portal:${selected}:${flags}:${path}`);
      checks++;
    }
    assert.equal(canAccessDashboardPath(session,"/dashboard/unknown"),selected.includes("admin"));
    assert.equal(canAccessDashboardPath(session,"/dashboard/store-escape"),selected.includes("admin"));
    assert.equal(getDefaultRedirectForSession(session),"/portal");
  }
  assert.equal(checks,53248);
});

test("explicit member/cell-leader policy stays restricted regardless of role order or duplicates",()=>{
  for(const selected of [["member_common"],["cell_leader"],["member_common","cell_leader"],["cell_leader","member_common","cell_leader"]] as AppUserRole[][]){
    const session:AppSession={memberId:"audit",name:"Audit",email:"audit@example.test",source:"imported",roles:selected};
    for(const path of Object.keys(matrix))assert.equal(canAccessDashboardPath(session,path),path==="/dashboard/cells"&&selected.includes("cell_leader"),`${selected}:${path}`);
  }
  for(const path of Object.keys(matrix))assert.equal(canAccessDashboardPath(null,path),false);
});
