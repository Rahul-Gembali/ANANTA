"""Render the original ANANTA steering wheel sprite. Blender 4.3+.

blender -b -t 6 --python tools/render-steering-wheel.py -- /tmp/ananta-wheel.png
convert /tmp/ananta-wheel.png -quality 87 -define webp:alpha-quality=100 src/controls/steering-wheel.webp
"""
import bpy
import math
import sys
from mathutils import Vector

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 96
scene.cycles.use_denoising = False
scene.render.resolution_x = scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"
scene.view_settings.view_transform = "AgX"
scene.world.color = (0.18, 0.18, 0.18)

def material(name, color, metallic=0, roughness=.5, grain=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    l = m.node_tree.links
    p = n.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Metallic"].default_value = metallic
    p.inputs["Roughness"].default_value = roughness
    if grain:
        tex = n.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = grain
        tex.inputs["Detail"].default_value = 2.5
        bump = n.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = .22
        bump.inputs["Distance"].default_value = .012
        l.new(tex.outputs["Fac"], bump.inputs["Height"])
        l.new(bump.outputs["Normal"], p.inputs["Normal"])
    return m

leather = material("Black grain leather", (.035,.042,.052), 0, .46, 125)
grip = material("Perforated leather pads", (.025,.032,.041), 0, .61, 155)
hub = material("Pebbled airbag cover", (.028,.036,.047), 0, .65, 150)
under = material("Graphite spoke frame", (.026,.032,.04), .15, .38)
alloy = material("Satin machined aluminum", (.43,.48,.54), .82, .29, 210)
button = material("Soft black controls", (.012,.016,.021), .02, .45)
seam = material("Recessed seam", (.008,.010,.014), 0, .8)
orange = material("ANANTA orange", (.94,.13,.025), .15, .37)
thread = material("Orange upholstery thread", (.67,.078,.012), 0, .68)
white = material("Laser etched control legends", (.66,.72,.77), .12, .42)
logo = material("Polished logo", (.60,.66,.75), .8, .22)

def assign(obj, mat, smooth=True):
    obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth=True
    return obj

# Circular wheel centered on the physical rotation pivot. Variable radial tube
# section gives it thicker, hand-shaped grips at 9 and 3 o'clock.
N, M = 216, 24
verts, faces = [], []
for i in range(N):
    a = i*math.tau/N
    g = math.exp(-((math.sin(a))/.50)**4)
    radius = .835 - .009*g
    thick = .106+.029*g
    for j in range(M):
        b = j*math.tau/M
        r = radius+thick*math.cos(b)
        verts.append((r*math.cos(a),r*math.sin(a), .025+(.106+.018*g)*math.sin(b)))
for i in range(N):
    for j in range(M):
        faces.append((i*M+j, ((i+1)%N)*M+j, ((i+1)%N)*M+(j+1)%M, i*M+(j+1)%M))
mesh=bpy.data.meshes.new("Leather rim")
mesh.from_pydata(verts,[],faces); mesh.update()
rim=bpy.data.objects.new("Sculpted leather grip",mesh); scene.collection.objects.link(rim)
assign(rim, leather)
rim.data.materials.append(grip)
rim.data.materials.append(orange)
for i in range(N):
    a=i*math.tau/N
    for j in range(M):
        p=mesh.polygons[i*M+j]
        if abs(math.sin(a))<.49: p.material_index=1
        if abs(a-math.pi/2)<.043: p.material_index=2

def prism(name, points, z, depth, bevel, mat):
    vs=[(x,y,z-depth/2) for x,y in points]+[(x,y,z+depth/2) for x,y in points]
    n=len(points)
    fs=[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update()
    ob=bpy.data.objects.new(name,me);scene.collection.objects.link(ob);assign(ob,mat,False)
    mod=ob.modifiers.new("Soft molded edges","BEVEL");mod.width=bevel;mod.segments=4
    mod=ob.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
    return ob

def symmetric(name, points, z, depth, bevel, mat):
    prism(name+" R",points,z,depth,bevel,mat)
    prism(name+" L",[(-x,y) for x,y in reversed(points)],z,depth,bevel,mat)

def line(name, pts, radius, mat):
    cu=bpy.data.curves.new(name,"CURVE");cu.dimensions="3D";cu.bevel_depth=radius;cu.bevel_resolution=2
    sp=cu.splines.new("POLY");sp.points.add(len(pts)-1)
    for p, v in zip(sp.points,pts):p.co=(*v,1)
    ob=bpy.data.objects.new(name,cu);scene.collection.objects.link(ob);ob.data.materials.append(mat)
    return ob

# Three sculpted spokes with a generous opening between hub and rim.
symmetric("Side spoke",[(.18,.13),(.69,.135),(.821,.085),(.82,-.066),(.27,-.185)],-.026,.134,.035,under)
symmetric("Side satin trim",[(.28,-.097),(.69,-.02),(.777,-.005),(.76,-.06),(.31,-.155)],.061,.031,.012,alloy)
symmetric("Control panel",[(.299,.088),(.626,.09),(.676,.054),(.656,.009),(.30,-.068)],.058,.046,.027,button)
prism("Lower spoke frame",[(-.13,-.72),(.13,-.72),(.255,-.17),(-.255,-.17)],-.035,.14,.047,under)
prism("Lower satin spoke",[(-.119,-.712),(.119,-.712),(.206,-.22),(-.206,-.22)],.041,.052,.032,alloy)
prism("Lower recessed insert",[(-.049,-.652),(.049,-.652),(.109,-.25),(-.109,-.25)],.075,.023,.015,button)
prism("Airbag cover",[(-.29,.13),(-.205,.235),(.205,.235),(.29,.13),(.275,-.135),(.16,-.28),(-.16,-.28),(-.275,-.135)],.087,.17,.062,hub)
# Embossed circular badge and the game's three diagonal stripes.
bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=.098,depth=.013,location=(0,.005,.181))
assign(bpy.context.object,under)
for x,h in [(-.047,.060),(0,.083),(.047,.108)]:
    prism("ANANTA badge stripe",[(x-.013,-.045),(x+.013,-.045),(x+.038,-.045+h),(x+.012,-.045+h)],.191,.008,.003,orange)
# Recessed buttons and tiny etched markings. These are fixed decorative details.
for sign in (-1,1):
    for i in range(3):
        x=sign*(.37+.096*i); y=.008+.014*i
        prism("Spoke button",[(x-.039,y-.03),(x+.039,y-.03),(x+.039,y+.03),(x-.039,y+.03)],.088,.032,.013,under)
        line("Button glyph",[(x-.014,y,.108),(x+.014,y,.108)],.0036,white)
        if i==1:line("Plus glyph",[(x,y-.014,.108),(x,y+.014,.108)],.0036,white)
# Stitching follows the front-inside contour. Fine intersecting short threads
# appear in the leather seam without introducing any runtime geometry.
for i in range(92):
    a=i*math.tau/92
    if abs(math.sin(a))<.15 or abs(a-math.pi/2)<.07: continue
    g=math.exp(-((math.sin(a))/.50)**4)
    r=.835-.009*g-(.106+.029*g)*.64
    z=.025+(.106+.018*g)*.77
    line("Hand stitch",[(r*math.cos(a-.019),r*math.sin(a-.019),z+.006),
      ((r+.019)*math.cos(a+.019),(r+.019)*math.sin(a+.019),z+.008)],.0035,thread)
# Perforation texture: shallow dark points on the tops of both grip panels.
for sign in (-1,1):
    for i in range(-8,9):
        a=(0 if sign==1 else math.pi)+i*.053
        g=math.exp(-((math.sin(a))/.50)**4)
        for b in (1.00,1.35,1.70,2.05):
            r=.835-.009*g+(.106+.029*g)*math.cos(b)
            z=.025+(.106+.018*g)*math.sin(b)+.001
            bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=4,radius=.006,location=(r*math.cos(a),r*math.sin(a),z))
            ob=bpy.context.object; ob.scale.z=.35;assign(ob,seam)

def area(name, p, energy, size, color):
    data=bpy.data.lights.new(name,"AREA");data.energy=energy;data.shape="DISK";data.size=size;data.color=color
    ob=bpy.data.objects.new(name,data);scene.collection.objects.link(ob);ob.location=p
    ob.rotation_euler=(-ob.location).to_track_quat("-Z","Y").to_euler()

area("Softbox upper left",(-2.4,3.1,4.2),560,3.0,(1,.90,.8))
area("Cool right fill",(3.0,.8,3.4),460,3.3,(.78,.88,1))
area("Lower reflected light",(0,-3.1,2.2),230,2.5,(.92,.95,1))
area("Rim edge",(-.2,2.4,-1.2),300,2.0,(.8,.89,1))
bpy.ops.object.camera_add(location=(0,0,5.0))
camera=bpy.context.object; camera.rotation_euler=(0,0,0)
camera.data.type="ORTHO";camera.data.ortho_scale=2.015;scene.camera=camera
scene.render.filepath = sys.argv[sys.argv.index("--")+1] if "--" in sys.argv else "/tmp/ananta-wheel.png"
bpy.ops.render.render(write_still=True)
