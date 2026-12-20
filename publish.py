"""Publish public Kiezkaffee dashboard data from a gh-pages checkout."""
import re, json, pathlib, subprocess, time

def command(*args):
    return subprocess.check_output(args, text=True)

def api(path):
    return json.loads(command("gh","api","repos/kenjiicefn/spiel/"+path))

def snapshot():
    runs=[]
    artifacts=api("actions/artifacts?per_page=100")["artifacts"]
    for r in api("actions/runs?per_page=100")["workflow_runs"]:
        if r["path"]!=".github/workflows/kiezkaffee.yml" or (r["head_repository"] or {}).get("full_name")!="kenjiicefn/spiel":
            continue
        d={k:r[k] for k in "id run_number head_branch head_sha display_title created_at status conclusion".split()}
        d["actor"]={"login":(r["actor"] or {}).get("login","Team")}
        d["common"]=r["event"]=="push" and r["head_branch"]=="cafe-weiterentwicklung"
        variants={}
        for a in artifacts:
            w=a.get("workflow_run") or {}
            if r["conclusion"]=="success" and not a["expired"] and w.get("id")==r["id"] and w.get("head_sha")==r["head_sha"]:
                variants.setdefault(a["name"],a)
        for prefix in ("Kiezkaffee-GEMEINSAM-Windows-","Kiezkaffee-Windows-"):
            a=variants.get(prefix+str(r["run_number"]))
            version=next((n[len(prefix):] for n in variants if n.startswith(prefix) and re.fullmatch(r"0[.]\d+[.]\d+",n[len(prefix):])),None)
            if version:
                a=variants[prefix+version]
            if a:
                d=d.copy()
                d["version"]=version
                d["combined"]="GEMEINSAM" in prefix
                d["file"]={k:a[k] for k in ("id","size_in_bytes","expires_at","created_at")}
                runs.append(d)
        if "file" not in d: runs.append(d)
    refs=[{"ref":line.split()[1]} for line in command("git","ls-remote","--heads","origin","team/*").splitlines()]
    return dict(refs=refs,runs=runs,at=int(time.time()*1000))

if __name__=="__main__":
    assert command("git","branch","--show-current").strip()=="gh-pages"
    path=pathlib.Path("status.json")
    data=snapshot()
    if path.exists():
        old=json.loads(path.read_text())
        if all(old[k]==data[k] for k in ("refs","runs")) and data["at"]-old["at"]<3600000:
            exit()
    path.write_text(json.dumps(data,ensure_ascii=False,indent=1)+"\n")
    subprocess.run(["git","add","status.json"],check=True)
    subprocess.run(["git","commit","-m","Teamstand aktualisiert","--","status.json"],check=True)
    subprocess.run(["git","push","origin","HEAD:gh-pages"],check=True)
