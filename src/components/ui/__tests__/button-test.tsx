import { fireEvent, render, screen } from "@testing-library/react-native";

import { Button } from "@/components/ui/button";

describe("<Button />", () => {
  it("calls onPress when pressed", async () => {
    const onPress = jest.fn();
    await render(<Button label="Publier l'évaluation" onPress={onPress} />);

    await fireEvent.press(screen.getByRole("button", { name: "Publier l'évaluation" }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("blocks presses while loading", async () => {
    const onPress = jest.fn();
    await render(<Button label="Envoyer" onPress={onPress} loading />);

    const button = screen.getByRole("button");
    expect(button).toBeBusy();
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
  });
});
