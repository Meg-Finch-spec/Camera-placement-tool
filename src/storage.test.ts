import {it,expect} from 'vitest';
import {demoProject} from './model';
import {projectArchive,readArchive,validateProject} from './storage';
it('round-trips all project resources, cameras, walls and extension data',()=>{const p=demoProject();expect(readArchive(projectArchive(p))).toEqual(p);});
it('rejects external or active images embedded in an untrusted project',()=>{const p=demoProject();p.plan.image='https://evil.example/plan.svg';expect(()=>validateProject(p)).toThrow();});
it('rejects duplicate camera numbers',()=>{const p=demoProject();p.cameras[1].number=p.cameras[0].number;expect(()=>validateProject(p)).toThrow();});
