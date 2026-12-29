from pathlib import Path
root=Path(__file__).resolve().parent
for name in ['workshop','lodge','cabin','grove','mason','running_gear','pilot']:
    path=root/(name+'.py')
    exec(compile(path.read_text(),str(path),'exec'))
save()
