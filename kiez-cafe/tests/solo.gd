extends SceneTree

const Progress = preload("res://ausbau/progress.gd")

func _initialize():
    run.call_deferred()

func run():
    var game = load("res://game.tscn").instantiate()
    root.add_child(game)
    await process_frame
    game.choose_slot(false)
    game.open_slot(0)
    game.home.skip()
    if game.lesson.active: game.lesson.finish(game)
    await process_frame
    if not game.playing or game.online or game.state.money != 60:
        quit(1)
        return
    game.state.sold = 3
    if Progress.rank(game.state) != 2 or Progress.points(game.state) != 1:
        quit(2)
        return
    Progress.unlock(game.state, 0)
    game.leave()
    game.open_slot(0)
    if game.state.sold != 3 or game.state.skills[0] != 1 or Progress.points(game.state) != 0:
        quit(3)
        return
    print("OK: Solo, Startgeld, Level 2, Talent und Spielstand")
    quit()
