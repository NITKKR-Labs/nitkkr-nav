import {Vector3} from 'three';

// Fit and contact landmarks, in bicycle-local metres. Both hands and the
// projected wheel must follow the tilted fork used by the mesh shader.
export const cycleStem=new Vector3(0,.53,-.132).normalize();
export const cycleAxle=new Vector3(0,.34,.622);
export const saddle=[0,.984,-.158];
