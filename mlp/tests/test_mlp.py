import ast
import contextlib
import io
import pathlib
import sys

import numpy as np
import pytest

MLP = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(MLP))

import data  # noqa: E402
import mlp  # noqa: E402
from network import (Network, binary_cross_entropy, cross_entropy,  # noqa: E402
                     one_hot, softmax)

DATASET = MLP / "data" / "data.csv"


@pytest.fixture(scope="module")
def trained(tmp_path_factory):
    d = tmp_path_factory.mktemp("run")
    tr, va, model = d / "tr.csv", d / "va.csv", d / "m.npy"
    mlp.main(["split", "--dataset", str(DATASET), "--train_out", str(tr), "--valid_out", str(va)])
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        mlp.main(["train", "--train", str(tr), "--valid", str(va), "--model", str(model), "--no-plot"])
    return tr, va, model, out.getvalue()


def test_split_partitions_rows(tmp_path):
    """R-mlp-01.a"""
    tr, va = tmp_path / "t.csv", tmp_path / "v.csv"
    mlp.main(["split", "--dataset", str(DATASET), "--train_out", str(tr), "--valid_out", str(va)])
    t, v = data.read_rows(tr), data.read_rows(va)
    assert len(v) == round(569 * 0.2)
    assert sorted(map(tuple, t + v)) == sorted(map(tuple, data.read_rows(DATASET)))


def test_split_is_repeatable_per_seed(tmp_path):
    """R-mlp-01.b"""
    def run(name, seed):
        out = tmp_path / name
        mlp.main(["split", "--dataset", str(DATASET), "--train_out", str(out), "--valid_out",
                  str(tmp_path / ("v" + name)), "--seed", str(seed)])
        return out.read_text()
    assert run("a.csv", 1) == run("b.csv", 1)
    assert run("a.csv", 1) != run("c.csv", 2)


def test_split_rejects_bad_input(tmp_path):
    """R-mlp-01.c"""
    bad = {"short": "1,M,1.0\n", "label": "1,X," + ",".join(["1"] * 30) + "\n",
           "text": "1,M," + ",".join(["a"] * 30) + "\n"}
    for name, body in bad.items():
        f = tmp_path / (name + ".csv")
        f.write_text(body)
        with pytest.raises(SystemExit) as e:
            mlp.main(["split", "--dataset", str(f), "--train_out", str(tmp_path / "o1"),
                      "--valid_out", str(tmp_path / "o2")])
        assert e.value.code != 0
    f = tmp_path / "nan.csv"
    f.write_text("1,M," + ",".join(["nan"] * 30) + "\n")
    with pytest.raises(SystemExit):
        mlp.main(["split", "--dataset", str(f), "--train_out", str(tmp_path / "o1"),
                  "--valid_out", str(tmp_path / "o2")])
    with pytest.raises(SystemExit):
        mlp.main(["split", "--dataset", str(tmp_path / "missing.csv")])
    one = tmp_path / "one.csv"
    one.write_text("1,M," + ",".join(["1"] * 30) + "\n")
    with pytest.raises(SystemExit):  # a 1-row split would leave validation empty
        mlp.main(["split", "--dataset", str(one), "--train_out", str(tmp_path / "o1"),
                  "--valid_out", str(tmp_path / "o2")])
    with pytest.raises(SystemExit):  # features whose mean overflows
        big = tmp_path / "big.csv"
        big.write_text("\n".join("1,M," + ",".join(["1e308"] * 30) for _ in range(5)) + "\n")
        mlp.main(["train", "--train", str(big), "--valid", str(big), "--no-plot"])
    with pytest.raises(SystemExit):
        mlp.main(["split", "--dataset", str(DATASET), "--seed", "-1"])
    with pytest.raises(SystemExit):  # unwritable output: a message, not a traceback
        mlp.main(["split", "--dataset", str(DATASET), "--train_out", str(tmp_path / "no" / "t"),
                  "--valid_out", str(tmp_path / "o2")])
    assert not (tmp_path / "o1").exists()


def test_training_features_are_standardized():
    """R-mlp-02.a"""
    x, _ = data.to_xy(data.read_rows(DATASET))
    x = np.hstack([x, np.ones((len(x), 1))])  # a constant feature
    m, s = data.fit_standardizer(x)
    z = data.standardize(x, m, s)
    assert np.allclose(z.mean(axis=0), 0) and np.allclose(z[:, :-1].std(axis=0), 1)
    assert np.isfinite(z).all()


def test_validation_uses_training_statistics():
    """R-mlp-02.b"""
    x, _ = data.to_xy(data.read_rows(DATASET))
    m, s = data.fit_standardizer(x[:400])
    z = data.standardize(x[400:], m, s)
    assert not np.allclose(z.mean(axis=0), 0)
    assert np.allclose(z, (x[400:] - m) / s)


def test_default_has_two_hidden_layers(tmp_path):
    """R-mlp-03.a"""
    args = mlp.parser().parse_args(["train"])
    assert args.layer == [24, 24]
    tr, va, model = trained_files(tmp_path, epochs=1)
    assert np.load(model, allow_pickle=True).item()["sizes"] == [30, 24, 24, 2]


def test_softmax_is_distribution_without_overflow():
    """R-mlp-03.b"""
    p = softmax(np.array([[1000.0, -1000.0], [0.0, 0.0], [1e5, 1e5]]))
    assert np.isfinite(p).all() and (p >= 0).all() and np.allclose(p.sum(axis=1), 1)
    net = Network([3, 4, 2], np.random.default_rng(0))
    assert np.allclose(net.predict_proba(np.random.default_rng(1).normal(size=(5, 3)) * 1e4).sum(axis=1), 1)


def test_bad_layer_sizes_exit_nonzero(tmp_path):
    """R-mlp-03.c"""
    tr, va, model = trained_files(tmp_path, epochs=1)
    for layer in (["0"], ["-3"], ["x"]):
        with pytest.raises(SystemExit) as e:
            mlp.main(["train", "--train", str(tr), "--valid", str(va), "--model", str(model),
                      "--no-plot", "--layer", *layer])
        assert e.value.code != 0


def trained_files(tmp_path, epochs):
    tr, va, model = tmp_path / "t.csv", tmp_path / "v.csv", tmp_path / "m.npy"
    mlp.main(["split", "--dataset", str(DATASET), "--train_out", str(tr), "--valid_out", str(va)])
    mlp.main(["train", "--train", str(tr), "--valid", str(va), "--model", str(model),
              "--no-plot", "--epochs", str(epochs)])
    return tr, va, model


def test_backprop_matches_finite_differences():
    """R-mlp-04.a"""
    rng = np.random.default_rng(3)
    net = Network([4, 5, 3, 2], rng)
    net.biases = [rng.normal(size=b.shape) for b in net.biases]
    x, y = rng.normal(size=(6, 4)), one_hot(rng.integers(0, 2, 6))
    dws, dbs = net.gradients(x, y)
    loss = lambda: cross_entropy(net.predict_proba(x), y)  # noqa: E731
    for params, grads in ((net.weights, dws), (net.biases, dbs)):
        for p, g in zip(params, grads):
            for idx in np.ndindex(p.shape):
                old = p[idx]
                p[idx] = old + 1e-6
                up = loss()
                p[idx] = old - 1e-6
                down = loss()
                p[idx] = old
                num = (up - down) / 2e-6
                assert abs(num - g[idx]) <= 1e-5 * max(1.0, abs(num), abs(g[idx]))


def test_default_training_learns_dataset(trained, capsys):
    """R-mlp-04.b"""
    tr, va, model, out = trained
    epochs = [l for l in out.splitlines() if l.startswith("epoch ")]
    loss = lambda line: float(line.split("loss: ")[1].split(" ")[0])  # noqa: E731
    assert loss(epochs[-1]) < loss(epochs[0])
    net, mean, std = mlp.load_model(str(model))
    x, y = data.to_xy(data.read_rows(va))
    assert net.evaluate(data.standardize(x, mean, std), y)[1] >= 0.95


def test_epoch_lines_format(tmp_path, capsys):
    """R-mlp-04.c"""
    trained_files(tmp_path, epochs=3)
    out = capsys.readouterr().out.splitlines()
    assert "x_train shape : (455, 30)" in out and "x_valid shape : (114, 30)" in out
    import re
    pat = r"epoch \d/3 - loss: \d\.\d{4} - acc: \d\.\d{4} - val_loss: \d\.\d{4} - val_acc: \d\.\d{4}"
    assert len([l for l in out if re.fullmatch(pat, l)]) == 3


def test_model_saved_and_plots_optional(tmp_path, monkeypatch, capsys):
    """R-mlp-04.d"""
    shown = []
    monkeypatch.setattr(mlp, "plot", lambda h: shown.append(sorted(h)))
    tr, va, model = trained_files(tmp_path, epochs=2)  # --no-plot
    assert model.exists() and str(model) in capsys.readouterr().out and not shown
    bare = tmp_path / "bare"  # no .npy suffix: saved exactly where the message says
    mlp.main(["train", "--train", str(tr), "--valid", str(va), "--model", str(bare),
              "--no-plot", "--epochs", "1"])
    assert bare.exists() and not (tmp_path / "bare.npy").exists()
    mlp.load_model(str(bare))
    mlp.main(["train", "--train", str(tr), "--valid", str(va), "--model", str(model), "--epochs", "2"])
    assert shown == [["acc", "loss", "val_acc", "val_loss"]]


def test_curves_saved_as_timestamped_files_without_window(tmp_path, monkeypatch, capsys):
    """R-mlp-04.g"""
    import re
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    plt.close("all")
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(plt, "show", lambda *a, **k: pytest.fail("a window was opened"))
    tr, va, model = trained_files(tmp_path, epochs=1)  # --no-plot
    assert not list(tmp_path.glob("*.png"))
    capsys.readouterr()
    mlp.main(["train", "--train", str(tr), "--valid", str(va), "--model", str(model), "--epochs", "2"])
    assert not plt.get_fignums()
    accuracy, loss = sorted(p.name for p in tmp_path.glob("*.png"))
    stamp = re.fullmatch(r"(\d{8}-\d{6})_loss\.png", loss)[1]
    assert accuracy == f"{stamp}_accuracy.png"
    out = capsys.readouterr().out
    for name in (loss, accuracy):
        assert (tmp_path / name).read_bytes().startswith(b"\x89PNG") and name in out


def test_same_seed_same_weights(tmp_path):
    """R-mlp-04.e"""
    w = []
    for name in ("a", "b"):
        d = tmp_path / name
        d.mkdir()
        w.append(np.load(trained_files(d, 3)[2], allow_pickle=True).item()["weights"])
    assert all(np.array_equal(a, b) for a, b in zip(*w))


def test_loss_flag_accepts_only_categorical_crossentropy(tmp_path, capsys):
    """R-mlp-04.f"""
    tr, va, default = trained_files(tmp_path, epochs=2)  # --loss omitted
    train = ["train", "--train", str(tr), "--valid", str(va), "--no-plot", "--epochs", "2"]
    named, bad = tmp_path / "named.npy", tmp_path / "bad.npy"
    mlp.main([*train, "--model", str(named), "--loss", "categoricalCrossentropy"])
    a, b = (np.load(m, allow_pickle=True).item() for m in (default, named))
    for key in ("weights", "biases"):
        assert all(np.array_equal(p, q) for p, q in zip(a[key], b[key], strict=True))
    capsys.readouterr()
    with pytest.raises(SystemExit) as e:
        mlp.main([*train, "--model", str(bad), "--loss", "meanSquaredError"])
    assert e.value.code not in (0, None) and "meanSquaredError" in capsys.readouterr().err
    assert not bad.exists()
    # the subject's own example arguments
    args = mlp.parser().parse_args("train --layer 24 24 24 --epochs 84 --loss categoricalCrossentropy "
                                   "--batch_size 8 --learning_rate 0.0314".split())
    assert (args.layer, args.loss) == ([24, 24, 24], "categoricalCrossentropy")


def test_binary_cross_entropy_value_and_saturation():
    """R-mlp-05.a"""
    p, y = np.array([0.9, 0.2]), np.array([1, 0])
    assert binary_cross_entropy(p, y) == pytest.approx(-(np.log(0.9) + np.log(0.8)) / 2)
    assert np.isfinite(binary_cross_entropy(np.array([0.0, 1.0]), np.array([1, 0])))


def test_predict_rejects_bad_model(tmp_path):
    """R-mlp-05.b"""
    junk = tmp_path / "junk.npy"
    junk.write_bytes(b"not a model")
    wrong = tmp_path / "wrong.npy"  # right keys, wrong value types
    np.save(wrong, {"sizes": [30, 2], "weights": "oops", "biases": [], "mean": 0, "std": 0}, allow_pickle=True)
    good = {"sizes": [30, 2], "weights": [np.zeros((30, 2))], "biases": [np.zeros(2)],
            "mean": np.zeros(30), "std": np.ones(30)}
    for name, bad in (("str", {**good, "weights": ["x"]}), ("std0", {**good, "std": np.zeros(30)}),
                      ("nan", {**good, "mean": np.full(30, np.nan)}), ("in", {**good, "sizes": [5, 2]})):
        np.save(tmp_path / (name + ".npy"), bad, allow_pickle=True)
    for m in (tmp_path / "missing.npy", junk, wrong, *(tmp_path / (n + ".npy") for n in ("str", "std0", "nan", "in"))):
        with pytest.raises(SystemExit) as e:
            mlp.main(["predict", "--model", str(m), "--dataset", str(DATASET)])
        assert e.value.code != 0


def test_predict_matches_last_val_acc(tmp_path, capsys):
    """R-mlp-05.c"""
    tr, va, model = trained_files(tmp_path, epochs=5)
    out = capsys.readouterr().out
    last = [l for l in out.splitlines() if l.startswith("epoch 5/5")][0]
    mlp.main(["predict", "--model", str(model), "--dataset", str(va)])
    pred = capsys.readouterr().out
    assert last.split("val_acc: ")[1] == pred.split("accuracy: ")[1].strip()


def test_predict_prints_each_row(tmp_path, capsys):
    """R-mlp-05.d"""
    tr, va, model = trained_files(tmp_path, epochs=5)
    capsys.readouterr()
    mlp.main(["predict", "--model", str(model), "--dataset", str(va)])
    *lines, summary = capsys.readouterr().out.splitlines()
    rows = data.read_rows(va)
    net, mean, std = mlp.load_model(str(model))
    p = net.predict_proba(data.standardize(data.to_xy(rows)[0], mean, std))
    assert lines == [f"{r[0]} - predicted: {'M' if m > b else 'B'} - p(M): {m:.4f} - actual: {r[1]}"
                     for r, (b, m) in zip(rows, p, strict=True)]
    right = sum(l.split("predicted: ")[1][0] == l[-1] for l in lines)
    assert summary.startswith("binary cross-entropy: ") and summary.endswith(f"accuracy: {right / len(rows):.4f}")


def test_imports_are_allowlisted():
    """R-mlp-06.a"""
    local = {p.stem for p in MLP.glob("*.py")}
    ok = set(sys.stdlib_module_names) | {"numpy", "matplotlib", "pytest"} | local
    for f in MLP.rglob("*.py"):
        for n in ast.walk(ast.parse(f.read_text())):
            names = [a.name for a in n.names] if isinstance(n, ast.Import) else \
                [n.module] if isinstance(n, ast.ImportFrom) and n.module else []
            for name in names:
                top = name.split(".")[0]
                assert top in ok and (top != "pytest" or "tests" in f.parts), f"{f}: {name}"


def test_bad_training_arguments_exit_nonzero(tmp_path):
    """R-mlp-07.a"""
    tr, va, model = trained_files(tmp_path, epochs=1)
    for bad in (["--epochs", "0"], ["--batch_size", "0"], ["--batch_size", "-5"],
                ["--learning_rate", "0"], ["--learning_rate", "-1"], ["--learning_rate", "nan"], ["--learning_rate", "inf"]):
        with pytest.raises(SystemExit) as e:
            mlp.main(["train", "--train", str(tr), "--valid", str(va), "--model", str(tmp_path / "x"),
                      "--no-plot", *bad])
        assert e.value.code != 0
    assert not (tmp_path / "x").exists()


@pytest.mark.filterwarnings("ignore::RuntimeWarning")  # the overflow is the point
def test_diverged_training_saves_no_model(tmp_path, monkeypatch):
    """R-mlp-07.b"""
    tr, va, model = trained_files(tmp_path, epochs=1)
    before = model.read_bytes()
    train = ["train", "--train", str(tr), "--valid", str(va), "--model", str(model), "--no-plot", "--epochs", "3"]
    with pytest.raises(SystemExit) as e:
        mlp.main([*train, "--learning_rate", "1e300"])
    assert "epoch 1" in str(e.value.code) and "--learning_rate" in str(e.value.code)
    # an infinite hidden weight can hide behind the clipped sigmoid and leave the loss finite
    monkeypatch.setattr(Network, "train_epoch", lambda net, *a: net.weights[0].__setitem__((0, 0), np.inf))
    with pytest.raises(SystemExit) as e:
        mlp.main(train)
    assert "epoch 1" in str(e.value.code)
    assert model.read_bytes() == before
