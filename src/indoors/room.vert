in vec4 surface;
out vec3 w;
out vec3 norm;
out vec3 base;
out vec2 vUv;
flat out vec4 data;
void main() {
  data=surface;
  vec4 p=instanceMatrix*vec4(position,1.);
  w=p.xyz;
  mat3 m=mat3(instanceMatrix);
  norm=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
  base=instanceColor;
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
}
