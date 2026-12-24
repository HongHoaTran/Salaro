// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title PayrollDisperser
 * @notice Atomic, fee-free ERC-20 payroll batches for Salaro on Arc.
 * @dev Transfers directly from the payer to recipients; no payroll balances,
 *      ownership, administration, or upgrade mechanism are maintained.
 *      Only the reentrancy guard maintains storage. Amounts are token base units
 *      (USDC and EURC use 6 decimals). Native gas payments are not accepted.
 *      Intended for plain ERC-20 tokens, not fee-on-transfer or rebasing tokens.
 *      Unsolicited token transfers cannot be prevented and cannot be recovered.
 */
contract PayrollDisperser is ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @notice Maximum recipients permitted in one batch.
    uint256 public constant MAX_BATCH = 200;

    error ZeroToken();
    error LengthMismatch(uint256 recipientsLength, uint256 amountsLength);
    error EmptyBatch();
    error BatchTooLarge(uint256 count, uint256 maximum);
    error InvalidRecipient(uint256 index, address recipient);
    error ZeroAmount(uint256 index);

    /// @notice Emitted after each successful transfer within an atomic batch.
    event Payment(
        address indexed payer,
        address indexed token,
        address indexed recipient,
        uint256 amount
    );

    /// @notice Emitted after all transfers succeed; a zero reference means unspecified.
    event BatchPaid(
        address indexed payer,
        address indexed token,
        uint256 count,
        uint256 total,
        bytes32 referenceId
    );

    /**
     * @notice Pay a batch without a payroll reference.
     * @param token ERC-20 token approved by the caller for the batch total.
     * @param recipients Nonzero recipient addresses, excluding this contract.
     * @param amounts Positive amounts in token base units.
     * @dev Equivalent to the referenced overload with bytes32(0).
     */
    function disperse(
        IERC20 token,
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external nonReentrant {
        _disperse(token, recipients, amounts, bytes32(0));
    }

    /**
     * @notice Pay a batch with an optional application-defined payroll reference.
     * @param token ERC-20 token approved by the caller for the batch total.
     * @param recipients Nonzero recipient addresses, excluding this contract.
     * @param amounts Positive amounts in token base units.
     * @param referenceId Payroll period or other reference; zero means unspecified.
     * @dev Validates the entire batch before making any token call. Each transfer
     *      uses safeTransferFrom directly from msg.sender. Any failure reverts
     *      all transfers and logs. References are metadata, not replay protection.
     */
    function disperse(
        IERC20 token,
        address[] calldata recipients,
        uint256[] calldata amounts,
        bytes32 referenceId
    ) external nonReentrant {
        _disperse(token, recipients, amounts, referenceId);
    }

    /**
     * @notice Sum arbitrary token-base-unit amounts without modifying state.
     * @param amounts Amounts to sum; an empty array returns zero.
     * @return total The checked sum; overflow reverts.
     * @dev Does not apply payroll batch size or nonzero-amount validation.
     */
    function totalOf(uint256[] calldata amounts) external pure returns (uint256 total) {
        for (uint256 i; i < amounts.length; ++i) {
            total += amounts[i];
        }
    }

    function _disperse(
        IERC20 token,
        address[] calldata recipients,
        uint256[] calldata amounts,
        bytes32 referenceId
    ) private {
        if (address(token) == address(0)) revert ZeroToken();

        uint256 count = recipients.length;
        if (count != amounts.length) revert LengthMismatch(count, amounts.length);
        if (count == 0) revert EmptyBatch();
        if (count > MAX_BATCH) revert BatchTooLarge(count, MAX_BATCH);

        uint256 total = 0;
        for (uint256 i; i < count; ++i) {
            address recipient = recipients[i];
            // Reject self-payment so a batch cannot leave tokens in this contract.
            if (recipient == address(0) || recipient == address(this)) {
                revert InvalidRecipient(i, recipient);
            }
            if (amounts[i] == 0) revert ZeroAmount(i);
            total += amounts[i];
        }

        for (uint256 i; i < count; ++i) {
            token.safeTransferFrom(msg.sender, recipients[i], amounts[i]);
            emit Payment(msg.sender, address(token), recipients[i], amounts[i]);
        }

        emit BatchPaid(msg.sender, address(token), count, total, referenceId);
    }
}
